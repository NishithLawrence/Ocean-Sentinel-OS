"""AI Recommendation Service.

Processes output from app.ai.risk_engine without modifying risk_engine.py logic.
Generates risk explainability (contributors breakdown, human-readable explanations)
and operational mission recommendations (objectives, duration, team selection).
"""
from typing import Any
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.risk_engine import assess_reef
from app.models.team import Team


def generate_ai_recommendation(reef: Any, db: Session | None = None) -> dict[str, Any]:
    assessment = assess_reef(reef)

    # 1. Calculate exact Risk Contributors matching risk_engine.py rule logic
    coral_health_pts = 0
    if reef.coral_health <= 25:
        coral_health_pts = 35
    elif reef.coral_health <= 50:
        coral_health_pts = 25
    elif reef.coral_health <= 75:
        coral_health_pts = 10

    sea_temp_pts = 0
    if reef.sea_temperature >= 32:
        sea_temp_pts = 30
    elif reef.sea_temperature >= 30:
        sea_temp_pts = 20
    elif reef.sea_temperature >= 28:
        sea_temp_pts = 10

    bleaching_pts = 25 if reef.bleaching_alert else 0

    ghost_net_pts = 0
    if reef.ghost_net_distance is not None:
        if reef.ghost_net_distance <= 1:
            ghost_net_pts = 25
        elif reef.ghost_net_distance <= 5:
            ghost_net_pts = 15
        elif reef.ghost_net_distance <= 10:
            ghost_net_pts = 5

    protected_area_pts = -5 if reef.protected_area else 0

    contributors = {
        'coral_health': coral_health_pts,
        'sea_temperature': sea_temp_pts,
        'bleaching': bleaching_pts,
        'ghost_nets': ghost_net_pts,
        'protected_area': protected_area_pts,
        'final_score': assessment['risk_score'],
    }

    # 2. Human-Readable Explanations describing WHY score was received
    explanations: list[str] = []
    if reef.coral_health <= 25:
        explanations.append(f"Coral health ({reef.coral_health}%) is critically low (below 25%), contributing +35 to risk.")
    elif reef.coral_health <= 50:
        explanations.append(f"Coral health ({reef.coral_health}%) is below recommended threshold (50%), contributing +25 to risk.")
    elif reef.coral_health <= 75:
        explanations.append(f"Coral health ({reef.coral_health}%) shows minor stress (below 75%), contributing +10 to risk.")
    else:
        explanations.append(f"Coral health ({reef.coral_health}%) is in optimal condition.")

    if reef.sea_temperature >= 32:
        explanations.append(f"Sea surface temperature ({reef.sea_temperature}°C) exceeds critical limit (32°C), contributing +30 to thermal stress.")
    elif reef.sea_temperature >= 30:
        explanations.append(f"Elevated sea surface temperature ({reef.sea_temperature}°C) indicates thermal stress, contributing +20 to risk.")
    elif reef.sea_temperature >= 28:
        explanations.append(f"Sea surface temperature ({reef.sea_temperature}°C) is approaching thermal warning limit, contributing +10 to risk.")
    else:
        explanations.append(f"Sea surface temperature ({reef.sea_temperature}°C) is within safe limits.")

    if reef.bleaching_alert:
        explanations.append("Active bleaching alert detected for this reef sector, contributing +25 to risk.")

    if reef.ghost_net_distance is not None:
        if reef.ghost_net_distance <= 1:
            explanations.append(f"Ghost fishing gear detected extremely close ({reef.ghost_net_distance} km), contributing +25 to risk.")
        elif reef.ghost_net_distance <= 5:
            explanations.append(f"Ghost fishing gear detected nearby ({reef.ghost_net_distance} km), contributing +15 to risk.")
        elif reef.ghost_net_distance <= 10:
            explanations.append(f"Ghost fishing gear reported in proximity ({reef.ghost_net_distance} km), contributing +5 to risk.")

    if reef.protected_area:
        explanations.append("Active Marine Protected Area (MPA) status provides baseline conservation mitigation (-5 risk points).")

    # 3. AI Operational Recommendation
    if reef.ghost_net_distance is not None and reef.ghost_net_distance <= 5:
        mission_type = "Ghost Net Cleanup"
        target_spec = "Cleanup Specialist"
        outcomes = ["Remove ghost nets", "Clear entanglement hazards", "Collect updated telemetry", "Prevent reef degradation"]
        duration = "2 - 4 Days"
    elif reef.bleaching_alert or reef.sea_temperature >= 32:
        mission_type = "Bleaching Assessment"
        target_spec = "Survey Specialist"
        outcomes = ["Assess coral health", "Collect updated telemetry", "Monitor thermal stress", "Prevent reef degradation"]
        duration = "2 - 3 Days"
    elif reef.coral_health <= 25:
        mission_type = "Emergency Reef Restoration"
        target_spec = "Restoration Specialist"
        outcomes = ["Plant coral fragments", "Assess coral health", "Collect updated telemetry", "Prevent reef degradation"]
        duration = "3 - 5 Days"
    elif reef.coral_health <= 50:
        mission_type = "Coral Health Survey"
        target_spec = "Coral Survey Specialist"
        outcomes = ["Assess coral health", "Measure reef canopy density", "Collect updated telemetry", "Prevent reef degradation"]
        duration = "2 - 3 Days"
    else:
        mission_type = "Water Quality Inspection"
        target_spec = "Inspection Specialist"
        outcomes = ["Collect updated telemetry", "Inspect water quality", "Prevent reef degradation"]
        duration = "1 - 2 Days"

    # Map risk_score to priority
    score = assessment['risk_score']
    priority = "CRITICAL" if score >= 70 else "HIGH" if score >= 50 else "MEDIUM" if score >= 25 else "LOW"

    # Recommend only a real, available team with the required specialization.
    matched = None
    if db is not None:
        matched = db.scalar(
            select(Team).where(
                Team.specialization.ilike(f'%{target_spec}%'),
                Team.availability.is_(True),
                Team.status == 'Available',
                Team.member_count > 0,
            ).order_by(Team.id).limit(1)
        )

    operational_recommendation = {
        'mission_type': mission_type,
        'priority': priority,
        'suggested_team_id': matched.id if matched else None,
        'suggested_team_name': matched.team_name if matched else None,
        'team_message': None if matched else 'No suitable team available.',
        'estimated_duration': duration,
        'expected_outcome': outcomes,
        'suggested_title': f"{mission_type} - {reef.reef_name}",
        'suggested_description': f"Operational mission for {reef.reef_name}. Target: Execute {mission_type.lower()} to address active threats (Coral Health: {reef.coral_health}%, Temp: {reef.sea_temperature}°C)."
    }

    # Calculate deterministic AI Confidence percentage
    metrics_present = sum([
        reef.coral_health is not None,
        reef.sea_temperature is not None,
        reef.bleaching_alert is not None,
        reef.protected_area is not None,
        reef.ghost_net_distance is not None,
    ])
    confidence_val = round(90.0 + (metrics_present * 1.8), 1)
    confidence = f"{confidence_val}%"

    return {
        **assessment,
        'ai_confidence': confidence,
        'risk_contributors': contributors,
        'explanations': explanations,
        'operational_recommendation': operational_recommendation,
    }
