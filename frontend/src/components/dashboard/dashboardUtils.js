const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

/**
 * Best available average coral health (0-100), or null when there is no real data.
 * Prefers the mean of per-reef values; falls back to dashboard.average_coral_health
 * only when it is a positive number (an API default of 0 is treated as "no data").
 */
export function resolveAverageHealth({ dashboard = null, reefs = [] } = {}) {
  const values = reefs.map((r) => r?.coral_health).filter(isNum)
  if (values.length > 0) {
    return values.reduce((sum, v) => sum + v, 0) / values.length
  }
  const fallback = dashboard?.average_coral_health
  return isNum(fallback) && fallback > 0 ? fallback : null
}

/**
 * Risk score 0-100 (higher = riskier). Returns null when health data is missing,
 * so the UI can show "No data" instead of an invented number.
 */
export function computeRiskScore(averageHealth, alerts = []) {
  if (!isNum(averageHealth)) return null
  const healthFactor = Math.max(0, 100 - averageHealth) * 0.6
  const critical = alerts.filter((a) => a.severity === 'Critical').length
  const high = alerts.filter((a) => a.severity === 'High').length
  const alertFactor = critical * 18 + high * 8
  return Math.min(100, Math.round(healthFactor + alertFactor))
}

/** Shared four-level risk scale used across badges, gauges, maps and reports. */
export function riskLevel(score) {
  if (!isNum(score)) return 'Unknown'
  if (score >= 75) return 'Critical'
  if (score >= 50) return 'High'
  if (score >= 25) return 'Moderate'
  return 'Low'
}

/** Tailwind classes per risk level (status colours only, never brand colours). */
export const RISK_STYLES = {
  Low: {
    text: 'text-risk-low',
    border: 'border-risk-low/30',
    bg: 'bg-risk-low/10',
    dot: 'bg-risk-low',
  },
  Moderate: {
    text: 'text-risk-moderate',
    border: 'border-risk-moderate/30',
    bg: 'bg-risk-moderate/10',
    dot: 'bg-risk-moderate',
  },
  High: {
    text: 'text-risk-high',
    border: 'border-risk-high/30',
    bg: 'bg-risk-high/10',
    dot: 'bg-risk-high',
  },
  Critical: {
    text: 'text-risk-critical',
    border: 'border-risk-critical/30',
    bg: 'bg-risk-critical/10',
    dot: 'bg-risk-critical',
  },
  Unknown: {
    text: 'text-slate-300',
    border: 'border-slate-400/30',
    bg: 'bg-slate-400/10',
    dot: 'bg-slate-400',
  },
}

/** Reef health status from a 0-100 health score (higher = healthier). */
export function healthStatus(score) {
  if (!isNum(score)) return 'No data'
  if (score >= 75) return 'Stable'
  if (score >= 50) return 'Monitoring'
  return 'Stressed'
}

export function buildHealthChart(coralHealthDistribution = []) {
  if (coralHealthDistribution.length === 0) {
    return [
      { label: '0-20', value: 0 },
      { label: '21-40', value: 0 },
      { label: '41-60', value: 0 },
      { label: '61-80', value: 0 },
      { label: '81-100', value: 0 },
    ]
  }
  return coralHealthDistribution.map((item) => ({
    label: item.range,
    value: item.count,
  }))
}

/** True when every bar is zero, so the chart card can show an empty state instead of a flat line. */
export function isHealthChartEmpty(chartData = []) {
  return chartData.every((d) => !d.value)
}

export function buildRecommendations({
  alerts = [],
  reefs = [],
  dashboard = null,
}) {
  const items = []
  const critical = alerts.filter((a) => a.severity === 'Critical')
  const bleaching = reefs.filter((r) => r.bleaching_alert)
  const averageHealth = resolveAverageHealth({ dashboard, reefs })

  if (averageHealth === null && reefs.length === 0) {
    return [
      'No reef data yet. Add reef sites or enable the telemetry simulator to generate recommendations.',
    ]
  }

  if (critical.length > 0) {
    items.push(
      `Review ${critical.length} critical alert${critical.length !== 1 ? 's' : ''} and assign response teams immediately.`,
    )
  }

  if (bleaching.length > 0) {
    items.push(
      `Deploy thermal stress surveys to ${bleaching.length} reef${bleaching.length !== 1 ? 's' : ''} with active bleaching signals.`,
    )
  }

  if (dashboard?.active_missions === 0 && dashboard?.total_missions > 0) {
    items.push(
      'No missions currently in progress. Schedule field operations for pending conservation work.',
    )
  }

  if (dashboard?.available_teams > 0 && dashboard?.active_missions > 0) {
    items.push(
      `${dashboard.available_teams} response team${dashboard.available_teams !== 1 ? 's' : ''} available for deployment.`,
    )
  }

  const lowHealth = reefs.filter(
    (r) => isNum(r.coral_health) && r.coral_health < 40,
  )

  if (lowHealth.length > 0) {
    items.push(
      `Prioritize restoration planning for ${lowHealth.length} reef${lowHealth.length !== 1 ? 's' : ''} below 40% health.`,
    )
  }

  if (items.length === 0 && averageHealth !== null && averageHealth >= 70) {
    items.push(
      'Reef health indices are stable. Maintain routine monitoring across all sites.',
    )
  }

  return items.slice(0, 4)
}

const levels = { low: 'Low', moderate: 'Moderate', medium: 'Moderate', high: 'High', critical: 'Critical' }

export function presentRisk(value) {
  return levels[String(value ?? '').trim().toLowerCase()] ?? 'Unknown'
}
