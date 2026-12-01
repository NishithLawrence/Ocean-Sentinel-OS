import RiskBadge from '../common/RiskBadge.jsx'
const accents = {
  cyan: { bg: 'bg-cyan-400/10', border: 'border-cyan-400/25', text: 'text-cyan-200' },
  emerald: { bg: 'bg-risk-low/10', border: 'border-risk-low', text: 'text-ink' },
  amber: { bg: 'bg-risk-moderate/10', border: 'border-risk-moderate', text: 'text-ink' },
  rose: { bg: 'bg-risk-critical/10', border: 'border-risk-critical', text: 'text-ink' },
  slate: { bg: 'bg-slate-400/10', border: 'border-slate-400/30', text: 'text-slate-300' },
}

export default function StatCard({
  label,
  value,
  note,
  icon: Icon,
  accent = 'cyan',
  severity,
  suffix,
  statusChip,
}) {
  const style = severity ?? accents[accent]
  const hasValue = Number.isFinite(value)
  const colors = `${style.bg} ${style.border} ${style.text}`

  return (
    <div
      className="surface min-w-0 rounded-3xl border border-cyan-400/15 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.35)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`grid size-10 place-items-center rounded-2xl border ${colors}`}>
            <Icon size={19} />
          </span>
          <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[11px] text-ink">
            SIMULATED
          </span>
        </div>
        {severity ? <RiskBadge level={statusChip} /> : statusChip && (
          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase ${colors}`}>
            {statusChip}
          </span>
        )}
      </div>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        {hasValue ? Math.round(value) : '--'}
        {hasValue && suffix && <span className="ml-1 text-xs font-semibold text-slate-400">{suffix}</span>}
      </p>
      {note && <p className="mt-1 text-xs text-slate-400">{note}</p>}
    </div>
  )
}
