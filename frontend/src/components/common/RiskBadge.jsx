import { CircleCheck, CircleHelp, CircleAlert, TriangleAlert, ShieldAlert } from 'lucide-react'
import { presentRisk, RISK_STYLES } from '../dashboard/dashboardUtils.js'

const icons = { Low: CircleCheck, Moderate: CircleAlert, High: TriangleAlert, Critical: ShieldAlert, Unknown: CircleHelp }
export default function RiskBadge({ level, label }) {
  const name = presentRisk(level)
  const style = RISK_STYLES[name]
  const Icon = icons[name]
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold text-ink ${style.border} ${style.bg}`}>
      <Icon aria-hidden="true" size={14} className={`shrink-0 ${style.text}`} />
      {label ?? name}
    </span>
  )
}
