from datetime import UTC
from time import perf_counter

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.ai.risk_engine import fuse_bleaching_risk
from app.models.prediction import Prediction, SimulatedTelemetry
from app.schemas.prediction import HistoryEntry, LOW_CONFIDENCE_THRESHOLD
from app.services.image_preprocessing import decode_image
from app.services.inference_service import InferenceService


def save_prediction(db: Session, user_id: int, site_id: int, content: bytes, content_type: str, inference: InferenceService) -> HistoryEntry:
    query = select(SimulatedTelemetry).where(SimulatedTelemetry.site_id == site_id)
    latest = db.scalar(query.order_by(SimulatedTelemetry.observed_at.desc(), SimulatedTelemetry.id.desc()).limit(1))
    telemetry = None if latest is None else {
        'dhw': latest.dhw, 'sst_anomaly': latest.sst_anomaly, 'source': 'simulated',
    }
    start = perf_counter()
    with decode_image(content, content_type) as image:
        probabilities = inference.predict(image)
    predicted_class = max(probabilities, key=probabilities.__getitem__)
    risk, explanation, actions = fuse_bleaching_risk(probabilities['bleached'], latest.dhw if latest is not None else None)
    if inference.mode == 'stub':
        explanation.insert(0, 'Probabilities come from deterministic stand-in inference (stub).')
    latency_ms = round((perf_counter() - start) * 1000)

    record = Prediction(
        user_id=user_id, site_id=site_id, predicted_class=predicted_class,
        confidence=probabilities[predicted_class], probabilities_json=probabilities, risk_level=risk,
        explanation_json={'explanation': explanation, 'recommended_actions': actions}, telemetry_json=telemetry,
        latency_ms=latency_ms, model_version=inference.model_version,
    )
    try:
        db.add(record)
        db.flush()
        result = prediction_entry(record)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise
    return result


def prediction_entry(record: Prediction) -> HistoryEntry:
    return HistoryEntry(
        prediction_id=record.id, predicted_class=record.predicted_class, confidence=record.confidence,
        low_confidence=record.confidence < LOW_CONFIDENCE_THRESHOLD, probabilities=record.probabilities_json,
        telemetry=record.telemetry_json, risk=record.risk_level, model_version=record.model_version,
        latency_ms=record.latency_ms, user_id=record.user_id, site_id=record.site_id,
        created_at=record.created_at if record.created_at.tzinfo else record.created_at.replace(tzinfo=UTC),
        **record.explanation_json,
    )
