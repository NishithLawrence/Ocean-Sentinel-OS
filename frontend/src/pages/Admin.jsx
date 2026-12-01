import { Shield, Users, Database } from 'lucide-react'
import Card from '../components/common/Card.jsx'

const modules = [
  ['Access control', 'Account roles and permissions', Shield],
  ['Response teams', 'Operational capacity registry', Users],
  ['Data sources', 'Reef and environmental datasets', Database],
]

export default function Admin() {
  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">System governance</p>
        <h1 className="page-title mt-1">Administration</h1>
        <p className="page-subtitle">Administrative tools are currently unavailable in this view.</p>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {modules.map(([title, description, Icon]) => (
          <Card key={title}>
            <div className="grid size-11 place-items-center rounded-2xl bg-ocean-900 text-brand-2"><Icon size={20} /></div>
            <h2 className="mt-5 font-semibold text-ink">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
