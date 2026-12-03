import { Link } from 'react-router-dom'
import { ArrowUpRight, BarChart3, BellRing, FileText, Map, Plus, Users } from 'lucide-react'
import Card from '../common/Card.jsx'

const actions = [
  { to: '/missions', label: 'Create mission', category: 'ACTION // DISPATCH', icon: Plus, variant: 'primary' },
  { to: '/reefs', label: 'Reef intelligence', category: 'SPATIAL // MAP', icon: Map, variant: 'secondary' },
  { to: '/alerts', label: 'Review alerts', category: 'TELEMETRY // SIGNALS', icon: BellRing, variant: 'secondary' },
  { to: '/reports', label: 'Generate report', category: 'INTELLIGENCE // DOCS', icon: FileText, variant: 'secondary' },
  { to: '/teams', label: 'Response teams', category: 'TACTICAL // FLEET', icon: Users, variant: 'secondary' },
  { to: '/analytics', label: 'Analytics', category: 'PREDICTIVE // DATA', icon: BarChart3, variant: 'secondary' },
]

export default function QuickActions() {
  return (
    <Card title="Quick actions" eyebrow="Command shortcuts">
      <div className="grid gap-3 sm:grid-cols-2">
        {actions.map(({ to, label, category, icon: Icon, variant }) => (
          <Link
            key={to + label}
            to={to}
            className="group relative flex overflow-hidden rounded-2xl border border-border hover:border-brand"
          >
            <div
              className={`flex w-full items-center justify-between gap-3 rounded-[15px] p-3.5 backdrop-blur-md transition-colors ${
                variant === 'primary'
                  ? 'bg-ocean-800 group-hover:bg-ocean-800/80'
                  : 'bg-ocean-850 group-hover:bg-ocean-800 border border-border'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand transition-colors group-hover:bg-brand/20">
                  <Icon size={17} />
                </span>
                <div>
                  <p className="text-xs font-bold text-ink group-hover:text-brand transition-colors">
                    {label}
                  </p>
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">
                    {category}
                  </p>
                </div>
              </div>


              <ArrowUpRight
                size={16}
                className="text-brand"
              />
            </div>
          </Link>
        ))}
      </div>
    </Card>
  )
}


