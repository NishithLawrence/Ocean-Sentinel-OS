import { Waves } from 'lucide-react'

export default function EmptyState({
  title = 'No active telemetry',
  description = 'Data streams and signals will populate automatically.',
  action,
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-dashed border-border bg-ocean-900 p-8 text-center backdrop-blur-sm">
      <div className="relative mx-auto mb-3 flex size-12 items-center justify-center">
        <span className="grid size-11 place-items-center rounded-2xl border border-brand/30 bg-brand/10 text-brand">
          <Waves size={20} />
        </span>
      </div>
      <h3 className="text-sm font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

