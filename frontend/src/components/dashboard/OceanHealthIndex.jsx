import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Card from '../common/Card.jsx'
import Badge from '../common/Badge.jsx'
import { isHealthChartEmpty } from './dashboardUtils.js'

const tooltipStyle = {
  background: 'var(--ocean-900)',
  border: '1px solid rgba(148,210,255,.2)',
  borderRadius: 14,
  color: 'var(--ink)',
}

const statusStyles = {
  Stable: { variant: 'success', ring: 'border-risk-low' },
  Monitoring: { variant: 'warning', ring: 'border-risk-moderate' },
  Stressed: { variant: 'danger', ring: 'border-risk-critical' },
}

export default function OceanHealthIndex({ score, chartData, status }) {
  const style = statusStyles[status]
  const hasScore = Number.isFinite(score)

  return (
    <Card
      title="Ocean Health Index"
      eyebrow="Simulated reef health"
      action={style ? <Badge variant={style.variant}>{status}</Badge> : (
        <span className="rounded-full border border-slate-400/30 bg-slate-400/10 px-2 py-1 text-xs text-slate-300">{status}</span>
      )}
    >
      <div className="grid gap-6 lg:grid-cols-[140px_minmax(0,1fr)] lg:items-center">
        {hasScore ? (
          <div className={`mx-auto grid size-32 place-items-center rounded-full border-[10px] ${style?.ring ?? 'border-slate-300/20'}`}>
            <div className="text-center">
              <p className="font-mono text-4xl font-bold text-white">{Math.round(score)}</p>
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-300">/ 100</p>
            </div>
          </div>
        ) : (
          <p className="py-5 text-center font-mono text-3xl text-slate-400">--</p>
        )}

        {chartData === null || isHealthChartEmpty(chartData) ? (
          <p className="grid min-h-24 place-items-center text-sm text-slate-300">
            {chartData === null ? 'Health distribution unavailable' : 'No readings yet'}
          </p>
        ) : (
          <div className="h-52 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="oceanHealth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand-2)" stopOpacity=".45" />
                    <stop offset="100%" stopColor="var(--brand-2)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <Tooltip labelStyle={{ color: 'var(--ink)' }} itemStyle={{ color: 'var(--ink)' }} contentStyle={tooltipStyle} />
                <XAxis dataKey="label" stroke="var(--muted)" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                <YAxis hide domain={[0, 'auto']} />
                <Area isAnimationActive={false} name="Reefs" type="monotone" dataKey="value" stroke="var(--brand-2)" strokeWidth={2.5} fill="url(#oceanHealth)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  )
}
