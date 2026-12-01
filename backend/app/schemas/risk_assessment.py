"""Response contract for deterministic reef risk assessments."""
from typing import Any
from pydantic import BaseModel


class RiskAssessmentRead(BaseModel):
    reef_name: str
    overall_risk: str
    risk_score: int
    bleaching_risk: str
    pollution_risk: str
    conservation_priority: str
    recommendations: list[str]
    ai_confidence: str | None = None
    risk_contributors: dict[str, int] | None = None
    explanations: list[str] | None = None
    operational_recommendation: dict[str, Any] | None = None
