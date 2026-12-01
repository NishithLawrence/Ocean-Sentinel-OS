from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Prediction(Base):
    __tablename__ = 'predictions'

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True)
    site_id: Mapped[int] = mapped_column(ForeignKey('reefs.id'), index=True)
    predicted_class: Mapped[str] = mapped_column(String(32))
    confidence: Mapped[float]
    probabilities_json: Mapped[dict] = mapped_column(JSON)
    risk_level: Mapped[str] = mapped_column(String(16))
    explanation_json: Mapped[dict] = mapped_column(JSON)
    telemetry_json: Mapped[dict | None] = mapped_column(JSON)
    latency_ms: Mapped[int]
    model_version: Mapped[str] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)


class SimulatedTelemetry(Base):
    __tablename__ = 'simulated_telemetry'

    id: Mapped[int] = mapped_column(primary_key=True)
    site_id: Mapped[int] = mapped_column(ForeignKey('reefs.id'), index=True)
    dhw: Mapped[float]
    sst_anomaly: Mapped[float]
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
