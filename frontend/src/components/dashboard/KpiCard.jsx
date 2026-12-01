import Card from '../common/Card.jsx'

export default function KpiCard({ label = 'Metric', value = null }) {
  return (
    <div>
      <Card className="relative overflow-hidden border border-border">
        <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-3 font-mono text-3xl font-extrabold tracking-tight text-white">{value ?? '--'}</p>
        <div className="mt-4 h-1 w-16 rounded-full bg-brand" />
      </Card>
    </div>
  )
}
