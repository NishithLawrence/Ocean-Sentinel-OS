import { Link } from 'react-router-dom'
import { ArrowUpRight, Waves } from 'lucide-react'
import Card from '../common/Card.jsx'
import Badge from '../common/Badge.jsx'
import EmptyState from '../common/EmptyState.jsx'
import { healthStatus } from './dashboardUtils.js'

const healthVariants = { Stable: 'success', Monitoring: 'warning', Stressed: 'danger' }

export default function LiveReefMonitoring({ reefs = [] }) {
  const monitored = [...reefs]
    .sort((a, b) => (a.coral_health ?? 100) - (b.coral_health ?? 100))
    .slice(0, 5)

  return (
    <Card
      title="Reef monitoring"
      eyebrow={`${reefs.length} tracked sites`}
      action={
        <Link to="/reefs" className="flex items-center gap-1 text-xs text-cyan-200 hover:text-white">
          All reefs <ArrowUpRight size={13} />
        </Link>
      }
    >
      {monitored.length === 0 ? (
        <EmptyState title="No reefs monitored" description="Reef health data will populate once telemetry sites are registered." />
      ) : (
        <div className="space-y-3">
          {monitored.map((reef) => (
            <Link
              key={reef.id}
              to={`/reef/${reef.id}`}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-cyan-100/10 bg-white/3 p-4 transition-all duration-200 hover:border-cyan-300/25 hover:bg-white/6 hover:shadow-[0_8px_25px_rgba(0,0,0,0.3)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200 transition-colors group-hover:bg-cyan-300/20 group-hover:text-cyan-100">
                  <Waves size={16} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-white">{reef.reef_name}</p>
                  </div>
                  <p className="text-xs text-muted">{reef.country}</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {reef.bleaching_alert && <Badge variant="warning">Bleaching</Badge>}
                <span className="text-xs">
                  {Number.isFinite(reef.coral_health)
                    ? <Badge variant={healthVariants[healthStatus(reef.coral_health)]}>{healthStatus(reef.coral_health)} · {reef.coral_health}%</Badge>
                    : <span className="text-slate-300">No data</span>}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  )
}

