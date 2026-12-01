from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

LOW_CONFIDENCE_THRESHOLD = 0.60


class SimulatedTelemetryRead(BaseModel):
    dhw: float
    sst_anomaly: float
    source: Literal['simulated']


class PredictionRead(BaseModel):
    prediction_id: int
    predicted_class: str = Field(serialization_alias='class')
    confidence: float = Field(description='Highest class probability, on a 0–1 scale.', examples=[0.91])
    low_confidence: bool = Field(description='True only when confidence is strictly below 0.60.', examples=[False])
    probabilities: dict[str, float] = Field(description='Class probabilities on a 0–1 scale.', examples=[{'healthy': 0.09, 'bleached': 0.91}])
    telemetry: SimulatedTelemetryRead | None = Field(description='Null when no simulated observation is stored for this site.')
    risk: Literal['Low', 'Moderate', 'High', 'Critical']
    explanation: list[str]
    recommended_actions: list[str]
    model_version: Literal['stub', 'resnet50-v1']
    latency_ms: int = Field(description='Elapsed whole milliseconds from before decode through risk fusion, excluding upload and database work.')


class HistoryEntry(PredictionRead):
    site_id: int
    user_id: int
    created_at: datetime


class SiteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reef_name: str
    country: str


class ModelHealth(BaseModel):
    model_config = ConfigDict(json_schema_extra={'examples': [
        {'status': 'ok', 'model_loaded': False, 'model_version': 'stub', 'mode': 'stub'},
        {'status': 'ok', 'model_loaded': True, 'model_version': 'resnet50-v1', 'mode': 'onnx'},
        {'status': 'degraded', 'model_loaded': False, 'model_version': None, 'mode': 'onnx'},
    ]})

    status: Literal['ok', 'degraded']
    model_loaded: bool
    model_version: Literal['stub', 'resnet50-v1'] | None
    mode: Literal['stub', 'onnx']


class PredictionError(BaseModel):
    detail: str
    hint: str
