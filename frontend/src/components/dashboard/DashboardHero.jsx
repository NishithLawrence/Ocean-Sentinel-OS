import { useEffect, useState } from 'react'
import {
  Camera,
  ChevronDown,
  Clock,
  Compass,
  Cpu,
  Database,
  Plus,
  Sparkles,
  Thermometer,
  Zap,
} from 'lucide-react'
import Button from '../common/Button.jsx'
import RiskBadge from '../common/RiskBadge.jsx'

// Static decorative radar.
function RadarSweep() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-1/2 -z-0 size-[420px] -translate-y-1/2 translate-x-1/4 opacity-20 sm:opacity-25"
    >
      <div className="absolute inset-0 rounded-full border border-cyan-400/30" />
      <div className="absolute inset-8 rounded-full border border-cyan-400/20" />
      <div className="absolute inset-20 rounded-full border border-cyan-400/20" />
      <div className="absolute inset-32 rounded-full border border-cyan-400/15" />
      <div className="absolute inset-[45%] rounded-full border border-cyan-300/40 bg-cyan-400/10" />

      <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-400/20" />
      <div className="absolute inset-x-0 top-1/2 h-px bg-cyan-400/20" />

      <div className="absolute inset-0 rounded-full">
        <div
          className="h-1/2 w-1/2 origin-bottom-right rounded-tl-full"
          style={{
            background:
              'conic-gradient(from 270deg at 100% 100%, rgba(34, 211, 238, 0.45) 0deg, transparent 60deg)',
          }}
        />
      </div>
    </div>
  )
}

function InfoTile({
  icon: Icon,
  iconClass = 'text-cyan-400',
  label,
  children,
  className = '',
}) {
  return (
    <div className={`rounded-xl border border-cyan-100/10 bg-ocean-900 p-3 ${className}`}>
      <div className="mb-1 flex items-center gap-1.5 text-slate-300">
        <Icon size={13} className={iconClass} />
        <span className="font-mono text-[11px] uppercase tracking-wider">
          {label}
        </span>
      </div>
      {children}
    </div>
  )
}

/**
 * Props (all optional, all driven by real app data):
 * - userName, dateLabel
 * - dataMode: 'simulated' | 'live'
 * - reefCount, regionCount
 * - avgSeaTempC
 * - riskLevel
 * - modelStatus
 * - coralScanEnabled
 */
export default function DashboardHero({
  userName,
  dateLabel,
  dataMode = 'simulated',
  reefCount = null,
  regionCount = null,
  avgSeaTempC = null,
  riskLevel = 'Unknown',
  modelStatus = 'Not deployed',
  systemOnline = null,
  coralScanEnabled = false,
}) {
  const [utcClock, setUtcClock] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => {
    const updateTime = () => {
      const now = new Date()
      const hh = String(now.getUTCHours()).padStart(2, '0')
      const mm = String(now.getUTCMinutes()).padStart(2, '0')
      const ss = String(now.getUTCSeconds()).padStart(2, '0')
      setUtcClock(`${hh}:${mm}:${ss} UTC`)
    }
    updateTime()
    const timer = setInterval(updateTime, 1000)
    return () => clearInterval(timer)
  }, [])

  const isLive = dataMode === 'live'
  const show = (v, suffix = '') =>
    v === null || v === undefined ? '--' : `${v}${suffix}`

  return (
    <section
      className="surface relative overflow-hidden rounded-[2rem] border border-cyan-400/20 p-5 shadow-[0_25px_60px_rgba(0,0,0,0.45)] sm:p-7"
    >
      <RadarSweep />

      {/* Status bar */}
      <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-cyan-300/15 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-1 text-[11px] text-cyan-100">
            <span className="relative flex size-2">
              <span className={`relative inline-flex size-2 rounded-full ${systemOnline ? 'bg-risk-low' : 'bg-slate-400'}`} />
            </span>
            <span className="font-bold tracking-wider">
              {systemOnline === null ? 'CHECKING SYSTEM' : systemOnline ? 'SYSTEM ONLINE' : 'STATUS UNAVAILABLE'}
            </span>
          </div>

          {/* Honest data-source badge */}
          <div
            className={`rounded-full border px-3 py-1 text-[11px] font-bold tracking-wider ${
              isLive
                ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
            }`}
          >
            {isLive ? 'LIVE DATA' : 'SIMULATED DATA'}
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-slate-200">
          <Sparkles size={13} className="text-cyan-300" />
          <span>{dateLabel}</span>
        </div>
      </div>

      {/* Title + actions */}
      <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-6 xl:col-span-7">
          <div>
            <span className="eyebrow">Ocean Sentinel OS</span>
            <h1 className="page-title mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
              Reef Command Center
            </h1>
            <p className="page-subtitle mt-2 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {userName ? `Welcome back, ${userName}. ` : ''}
              Reef health, risk alerts and field missions in one operations console.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {coralScanEnabled && (
              <Button to="/coral-scan"><Camera size={15} /> Coral scan</Button>
            )}
            <Button to="/missions" variant={coralScanEnabled ? 'secondary' : 'primary'}>
              <Plus size={15} /> Deploy mission
            </Button>
            <Button to="/alerts" variant="secondary">
              <Zap size={14} /> Review alerts
            </Button>
          </div>
        </div>

        {/* System summary: collapsed on phones, always open on large screens */}
        <div className="lg:col-span-6 xl:col-span-5">
          <button
            type="button"
            onClick={() => setPanelOpen((open) => !open)}
            aria-expanded={panelOpen}
            aria-controls="system-summary"
            className="flex w-full items-center justify-between rounded-xl border border-cyan-400/25 bg-ocean-900 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-100 lg:hidden"
          >
            System summary
            <ChevronDown
              size={16}
              className={`transition-transform ${panelOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <div
            id="system-summary"
            className={`${panelOpen ? 'mt-3 block' : 'hidden'} rounded-2xl border border-cyan-400/25 bg-ocean-900 p-4 shadow-[0_10px_35px_rgba(0,0,0,0.5)] backdrop-blur-md lg:mt-0 lg:block`}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <InfoTile icon={Clock} label="UTC clock">
                <p className="font-mono text-sm font-bold tracking-tight text-cyan-100">
                  {utcClock || '--:--:-- UTC'}
                </p>
              </InfoTile>

              <InfoTile icon={Database} label="Data source">
                <p className={`text-xs font-semibold ${isLive ? 'text-ink' : 'text-muted'}`}>
                  {isLive ? 'NOAA / sensors' : 'Simulator'}
                </p>
              </InfoTile>

              <InfoTile icon={Compass} label="Monitored reefs">
                <p className="font-mono text-xs font-semibold text-cyan-100">
                  {show(reefCount)} reefs · {show(regionCount)} regions
                </p>
              </InfoTile>

              <InfoTile
                icon={Thermometer}
                iconClass="text-sky-300"
                label="Avg sea temp"
              >
                <p className="font-mono text-xs font-semibold text-slate-100">
                  {show(avgSeaTempC, ' °C')}
                </p>
              </InfoTile>

              <InfoTile icon={Cpu} label="Coral model">
                <p className="text-xs font-semibold text-slate-100">
                  {modelStatus}
                </p>
              </InfoTile>

              <InfoTile icon={Compass} label="Risk level">
                <RiskBadge level={riskLevel} />
              </InfoTile>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
