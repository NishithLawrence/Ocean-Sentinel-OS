import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Radar, Ship, Users, Waves } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import Card from '../components/common/Card.jsx'
import LoadingSpinner from '../components/common/LoadingSpinner.jsx'
import MarineMap from '../components/map/MarineMap.jsx'
import StatCard from '../components/dashboard/StatCard.jsx'
import DashboardHero from '../components/dashboard/DashboardHero.jsx'
import OceanHealthIndex from '../components/dashboard/OceanHealthIndex.jsx'
import AiRiskAssessment from '../components/dashboard/AiRiskAssessment.jsx'
import LiveReefMonitoring from '../components/dashboard/LiveReefMonitoring.jsx'
import RecentAlerts from '../components/dashboard/RecentAlerts.jsx'
import ActiveMissions from '../components/dashboard/ActiveMissions.jsx'
import MissionTimeline from '../components/dashboard/MissionTimeline.jsx'
import AiRecommendations from '../components/dashboard/AiRecommendations.jsx'
import QuickActions from '../components/dashboard/QuickActions.jsx'
import MissionStatusChart from '../components/dashboard/MissionStatusChart.jsx'
import AiConservationRecommendation from '../components/dashboard/AiConservationRecommendation.jsx'
import {
  buildHealthChart,
  buildRecommendations,
  computeRiskScore,
  healthStatus,
  resolveAverageHealth,
  riskLevel,
  RISK_STYLES,
} from '../components/dashboard/dashboardUtils.js'
import { analyticsService } from '../services/analyticsService.js'
import { alertService } from '../services/alertService.js'
import { missionService } from '../services/missionService.js'
import { reefService } from '../services/reefService.js'
import { useAuth } from '../hooks/useAuth.js'

const activeMissionStatuses = new Set(['planned', 'in progress', 'in_progress'])
const emptyList = []

async function loadResource(label, request, isValid) {
  try {
    const { data } = await request()
    if (isValid(data)) return { data }
  } catch {
    // Keep unavailable resources distinct from successful empty results.
  }
  return { data: null, unavailable: label }
}

export default function Dashboard() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [dashboard, setDashboard] = useState(null)
  const [alerts, setAlerts] = useState(null)
  const [missions, setMissions] = useState(null)
  const [reefs, setReefs] = useState(null)
  const [missionStatus, setMissionStatus] = useState(null)
  const [coralHealth, setCoralHealth] = useState(null)
  const [selectedReefId, setSelectedReefId] = useState(null)
  const [unavailable, setUnavailable] = useState([])
  const [systemHealth, setSystemHealth] = useState(undefined)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    const results = await Promise.all([
      loadResource('dashboard totals', analyticsService.getDashboard, (data) => Number.isFinite(data?.total_reefs)),
      loadResource('alerts', alertService.getAll, Array.isArray),
      loadResource('missions', missionService.getAll, Array.isArray),
      loadResource('reefs', reefService.getAll, Array.isArray),
      loadResource('mission status', analyticsService.getMissionStatus, Array.isArray),
      loadResource('health distribution', analyticsService.getCoralHealth, Array.isArray),
    ])
    if (id !== requestId.current) return
    const [dashRes, alertsRes, missionsRes, reefsRes, statusRes, healthRes] = results
    setDashboard(dashRes.data)
    setAlerts(alertsRes.data)
    setMissions(missionsRes.data)
    setReefs(reefsRes.data)
    setMissionStatus(statusRes.data)
    setCoralHealth(healthRes.data)
    setUnavailable(results.map((result) => result.unavailable).filter(Boolean))
    setLoading(false)
  }, [])

  useEffect(() => {
    load()

    window.addEventListener('ocean-sentinel:mission-created', load)
    return () => {
      requestId.current += 1
      window.removeEventListener('ocean-sentinel:mission-created', load)
    }
  }, [load])

  useEffect(() => {
    const controller = new AbortController()
    analyticsService.getSystemHealth(controller.signal)
      .then(({ data }) => { if (!controller.signal.aborted) setSystemHealth(data ?? null) })
      .catch(() => { if (!controller.signal.aborted) setSystemHealth(null) })
    return () => controller.abort()
  }, [])


  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [],
  )

  const reefReadings = reefs ?? emptyList
  const averageHealth = resolveAverageHealth({ dashboard, reefs: reefReadings })
  const score = alerts === null ? null : computeRiskScore(averageHealth, alerts)
  const level = riskLevel(score)
  const health = healthStatus(averageHealth)
  const criticalCount = alerts?.filter((alert) => alert.severity === 'Critical').length ?? null
  const activeMissions = dashboard?.active_missions ?? missions?.filter(
    (mission) => activeMissionStatuses.has(mission.status?.toLowerCase()),
  ).length ?? null
  const totalMissions = dashboard?.total_missions ?? missions?.length ?? null
  const healthChart = coralHealth === null ? null : buildHealthChart(coralHealth)
  const recommendations = reefs === null
    ? []
    : buildRecommendations({ alerts: alerts ?? emptyList, reefs, dashboard })
  const temperatures = reefReadings.map((reef) => reef.sea_temperature).filter(Number.isFinite)
  const avgSeaTempC = temperatures.length
    ? (temperatures.reduce((sum, value) => sum + value, 0) / temperatures.length).toFixed(1)
    : null
  const selectedReef = reefReadings.find((reef) => reef.id === selectedReefId) ?? reefReadings[0] ?? null
  const modelReady = systemHealth?.mode === 'onnx' && systemHealth?.model_loaded === true
  const userName = user?.full_name ?? user?.email?.split('@')[0] ?? null

  if (loading) return <LoadingSpinner label="Loading dashboard…" />

  return (
    <div className="space-y-5 sm:space-y-6">
      <DashboardHero
        userName={userName}
        dateLabel={dateLabel}
        dataMode="simulated"
        reefCount={dashboard?.total_reefs ?? reefs?.length ?? null}
        regionCount={null}
        avgSeaTempC={avgSeaTempC}
        riskLevel={level}
        modelStatus={modelReady ? 'Ready' : 'Not deployed'}
        systemOnline={systemHealth === undefined ? null : systemHealth?.status === 'ok'}
        coralScanEnabled
      />

      {unavailable.length > 0 && (
        <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Could not load {unavailable.join(', ')}.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ocean Health Index"
          value={averageHealth}
          suffix="/100"
          icon={Waves}
          accent={health === 'Stable' ? 'emerald' : health === 'Monitoring' ? 'amber' : health === 'Stressed' ? 'rose' : 'slate'}

          statusChip={health}
        />
        <StatCard
          label="AI Risk Index"
          value={score}
          icon={Bot}
          severity={RISK_STYLES[level]}

          statusChip={level}
        />
        <StatCard
          label="Active missions"
          value={activeMissions}
          note={totalMissions === null ? undefined : `${totalMissions} total`}
          icon={Ship}
          accent="cyan"

        />
        <StatCard
          label="Critical alerts"
          value={criticalCount}
          note={criticalCount > 0 ? 'Needs review' : undefined}
          icon={Radar}
          accent={criticalCount > 0 ? 'rose' : 'emerald'}

        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.85fr)]">
        <OceanHealthIndex score={averageHealth} chartData={healthChart} status={health} />
        <AiRiskAssessment score={score} level={level} criticalAlerts={criticalCount} noReefData={averageHealth === null && reefs?.length === 0} />
      </div>

      <Card
        title="Interactive world map"
        eyebrow="Spatial reef intelligence"
        action={
          <Link to="/reefs" className="flex items-center gap-1 text-xs text-cyan-200 hover:text-white">
            Open reef intelligence <ArrowUpRight size={13} />
          </Link>
        }
      >
        <MarineMap reefs={reefReadings} height="h-[420px]" onSelectReef={(reef) => setSelectedReefId(reef.id)} selectedReefId={selectedReef?.id} />
      </Card>

      <AiConservationRecommendation reef={selectedReef} onMissionDeployed={load} />


      <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        {reefs !== null && <LiveReefMonitoring reefs={reefs} />}
        {alerts !== null && <RecentAlerts alerts={alerts} />}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr_.85fr]">
        {missions !== null && <ActiveMissions missions={missions} />}
        {missions !== null && <MissionTimeline missions={missions} />}
        <QuickActions />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {missionStatus !== null && <MissionStatusChart data={missionStatus} />}
        {reefs !== null && <AiRecommendations recommendations={recommendations} />}
      </div>

      {(dashboard?.total_teams ?? 0) > 0 && (
        <div className="surface flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200">
              <Users size={18} />
            </span>
            <div>
              <p className="text-sm font-medium text-white">Response capacity</p>
              <p className="text-xs text-muted">
                {dashboard.available_teams} of {dashboard.total_teams} teams available for deployment
              </p>
            </div>
          </div>
          <Link to="/teams" className="text-sm text-cyan-200 hover:text-white">
            Manage teams →
          </Link>
        </div>
      )}
    </div>
  )
}
