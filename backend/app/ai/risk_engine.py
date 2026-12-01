"""Deterministic, explainable reef-risk rules with no external AI dependencies."""

HIGH_PROBABILITY = 0.70
MODERATE_PROBABILITY = 0.40
CRITICAL_DHW = 8
HIGH_DHW = 4
MODERATE_DHW = 1
SCAN_ACTIONS = {
    'Critical': ['Prioritize an urgent field assessment', 'Notify the conservation response team'],
    'High': ['Schedule inspection within 7 days', 'Increase monitoring to daily'],
    'Moderate': ['Schedule a follow-up survey', 'Review changes in bleaching observations'],
    'Low': ['Continue routine reef monitoring'],
}


def fuse_bleaching_risk(p_bleached: float, dhw: float | None) -> tuple[str, list[str], list[str]]:
    def matches(probability_threshold: float, dhw_threshold: int) -> list[str]:
        conditions = []
        if p_bleached >= probability_threshold:
            conditions.append(f'Bleached-class probability {p_bleached} is at least {probability_threshold:.2f}')
        if dhw is not None and dhw >= dhw_threshold:
            conditions.append(f'DHW {dhw} is at least {dhw_threshold}')
        return conditions

    conditions = matches(HIGH_PROBABILITY, CRITICAL_DHW)
    if len(conditions) == 2:
        level = 'Critical'
    elif conditions := matches(HIGH_PROBABILITY, HIGH_DHW):
        level = 'High'
    elif conditions := matches(MODERATE_PROBABILITY, MODERATE_DHW):
        level = 'Moderate'
    else:
        level = 'Low'
        conditions = [f'Bleached-class probability {p_bleached} is below {MODERATE_PROBABILITY:.2f}']
        if dhw is not None:
            conditions.append(f'DHW {dhw} is below {MODERATE_DHW}')
    if dhw is None:
        conditions.append('Simulated telemetry was unavailable. Risk used the image probability alone.')
    return level, conditions, SCAN_ACTIONS[level].copy()


def _risk_level(score: int) -> str:
    if score >= 70:
        return 'Critical'
    if score >= 50:
        return 'High'
    if score >= 25:
        return 'Medium'
    return 'Low'


def assess_reef(reef) -> dict[str, object]:
    """Assess recorded reef conditions across all 5 environmental parameters using fixed, explainable thresholds."""
    risk_score = 0
    bleaching_score = 0
    pollution_score = 0
    recommendations: list[str] = []

    # 1. Coral Health Assessment
    if reef.coral_health <= 25:
        risk_score += 35
        bleaching_score += 35
        recommendations.append('Prioritize an on-site coral health inspection and restoration planning.')
    elif reef.coral_health <= 50:
        risk_score += 25
        bleaching_score += 20
        recommendations.append('Increase coral health monitoring and schedule a conservation review.')
    elif reef.coral_health <= 75:
        risk_score += 10
        bleaching_score += 5

    # 2. Sea Surface Temperature (SST) Thermal Stress Assessment
    if reef.sea_temperature >= 32:
        risk_score += 30
        bleaching_score += 40
        recommendations.append('Issue an urgent thermal-stress monitoring alert.')
    elif reef.sea_temperature >= 30:
        risk_score += 20
        bleaching_score += 25
        recommendations.append('Monitor sea temperature closely for bleaching conditions.')
    elif reef.sea_temperature >= 28:
        risk_score += 10
        bleaching_score += 10

    # 3. Bleaching Alert Assessment
    if reef.bleaching_alert:
        risk_score += 25
        bleaching_score += 25
        recommendations.append('Validate the active bleaching alert with a field assessment.')

    # 4. Ghost Net Distance Assessment
    if reef.ghost_net_distance is not None:
        if reef.ghost_net_distance <= 1:
            risk_score += 25
            pollution_score = 90
            recommendations.append('Deploy a ghost-net removal mission immediately.')
        elif reef.ghost_net_distance <= 5:
            risk_score += 15
            pollution_score = 65
            recommendations.append('Plan a nearby ghost-net inspection and cleanup mission.')
        elif reef.ghost_net_distance <= 10:
            risk_score += 5
            pollution_score = 35
            recommendations.append('Monitor the reported ghost-net location.')

    # 5. Protected Area Status Assessment
    if reef.protected_area:
        risk_score = max(0, risk_score - 5)
        recommendations.append('Enforce active Marine Protected Area (MPA) conservation protocols.')
    elif risk_score >= 50:
        recommendations.append('Propose Marine Protected Area (MPA) designation for this high-risk reef.')

    risk_score = min(risk_score, 100)
    bleaching_score = min(bleaching_score, 100)
    if not recommendations:
        recommendations.append('Continue routine reef monitoring and scheduled condition surveys.')

    return {
        'reef_name': reef.reef_name,
        'overall_risk': _risk_level(risk_score),
        'risk_score': risk_score,
        'bleaching_risk': _risk_level(bleaching_score),
        'pollution_risk': _risk_level(pollution_score),
        'conservation_priority': _risk_level(risk_score),
        'recommendations': recommendations,
    }

