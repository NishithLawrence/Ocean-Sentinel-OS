import { Link } from 'react-router-dom'
import { ArrowUpRight, Ship } from 'lucide-react'
import Card from '../common/Card.jsx'
import Badge from '../common/Badge.jsx'
import EmptyState from '../common/EmptyState.jsx'

const statusLabel = (status) =>
  ({ IN_PROGRESS: 'In progress', PLANNED: 'Scheduled', COMPLETED: 'Completed', CANCELLED: 'Cancelled' }[status] ?? status)

export default function ActiveMissions({ missions = [] }) {
  const active = missions
    .filter((m) => m.status === 'IN_PROGRESS' || m.status === 'PLANNED')
    .slice(0, 5)

  return (
    <Card
      title="Active missions"
      eyebrow="Operational deployment"
      action={
        <Link to="/missions" className="flex items-center gap-1 text-xs text-brand hover:text-ink">
          Mission planner <ArrowUpRight size={13} />
        </Link>
      }
    >
      {active.length === 0 ? (
        <EmptyState title="No active missions" description="Deploy a new mission from the planner to begin operations." />
      ) : (
        <div className="space-y-3">
          {active.map((mission) => (
            <div
              key={mission.id}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-ocean-800/60 p-4 transition-colors duration-200 hover:border-control-border hover:bg-ocean-800"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand transition-colors group-hover:bg-brand/20">
                  <Ship size={16} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-ink">{mission.title}</p>
                    {mission.status === 'IN_PROGRESS' && (
                      <span className="relative flex size-1.5 shrink-0">
                        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-muted">{mission.scheduled_date}</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1 font-mono text-xs">
                <Badge>{statusLabel(mission.status)}</Badge>
                <Badge>{mission.priority}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

