import { Link } from 'react-router-dom'
import { BellRing, ArrowUpRight } from 'lucide-react'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import EmptyState from '../common/EmptyState.jsx'


export default function RecentAlerts({ alerts = [] }) {
  const recent = [...alerts]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 4)

  return (
    <Card
      title="Recent alerts"
      eyebrow="Environmental signal stream"
      action={
        <Link to="/alerts" className="flex items-center gap-1 text-xs text-brand hover:text-ink">
          All alerts <ArrowUpRight size={13} />
        </Link>
      }
    >
      {recent.length === 0 ? (
        <EmptyState title="Waters are quiet" description="New environmental assessment signals will populate here automatically." />
      ) : (
        <div className="space-y-3">
          {recent.map((alert) => (
            <article
              key={alert.id}
              className="group flex gap-3 rounded-2xl border border-border bg-ocean-800/60 p-4 transition-colors duration-200 hover:border-control-border hover:bg-ocean-800"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand transition-colors group-hover:bg-brand/20">
                <BellRing size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-ink">{alert.reef_name}</p>
                  </div>
                  <RiskBadge level={alert.severity} />
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{alert.message}</p>
                <p className="mt-2 font-mono text-[11px] text-muted">{new Date(alert.created_at).toLocaleString()}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </Card>
  )
}

