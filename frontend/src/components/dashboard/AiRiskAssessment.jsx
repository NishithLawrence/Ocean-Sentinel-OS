import { Bot } from 'lucide-react'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { RISK_STYLES } from './dashboardUtils.js'

export default function AiRiskAssessment({ score, level, criticalAlerts, noReefData }) {
  const style = RISK_STYLES[level]

  return (
    <Card
      title="AI Risk Assessment"
      eyebrow="Rule-based dashboard risk"
      action={<RiskBadge level={level} />}
    >
      {score === null ? (
        <p className="py-6 text-center text-sm text-slate-300">{noReefData ? 'No reef data yet' : 'No data'}</p>
      ) : (
        <>
          <div className={`mx-auto grid size-36 place-items-center rounded-full border-[10px] ${style.border} ${style.bg}`}>
            <div className="text-center">
              <Bot size={24} className={`mx-auto mb-1 ${style.text}`} />
              <p className="font-mono text-4xl font-bold text-white">{score}</p>
            </div>
          </div>
          <div className="mt-5 space-y-1.5 px-4">
            <div className="flex justify-between font-mono text-[11px] text-slate-400">
              <span>RISK INDEX</span>
              <span className="font-bold text-white">{score} / 100</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full border border-slate-400/20 bg-slate-900/80">
              <div className={`h-full rounded-full ${style.dot}`} style={{ width: `${score}%` }} />
            </div>
          </div>
        </>
      )}
      {criticalAlerts > 0 && (
        <p className="mt-4 text-center text-xs text-ink">
          {criticalAlerts} critical alert{criticalAlerts === 1 ? '' : 's'}
        </p>
      )}
    </Card>
  )
}
