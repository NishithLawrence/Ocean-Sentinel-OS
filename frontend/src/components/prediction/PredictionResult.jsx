import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import Button from '../common/Button.jsx'
import PredictionDownload from './PredictionDownload.jsx'
import { formatExplanation } from '../../utils/formatExplanation.js'

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })

export default function PredictionResult({ result, onReset }) {
  const { prediction_id, confidence, low_confidence, probabilities, telemetry, risk, explanation, recommended_actions, model_version, latency_ms } = result
  return (
    <Card title="Scan result" eyebrow={`Scan #${prediction_id}`} action={<RiskBadge level={risk} />}>
      <div className="space-y-6">
        {model_version === 'stub' && <p className="rounded-lg border border-risk-moderate p-3 text-sm font-bold text-ink">STUB MODEL — TEST ONLY</p>}
        <div>
          <p className="text-xs font-semibold text-muted">Predicted condition</p>
          <p className="text-2xl font-bold capitalize text-ink">{result.class}</p>
          <p className="mt-1 text-sm text-muted">Confidence <strong className="font-mono text-ink">{percent.format(confidence)}</strong></p>
        </div>
        {low_confidence && <p role="status" className="rounded-lg border border-risk-moderate bg-risk-moderate/10 p-3 text-sm font-semibold text-ink">Low confidence: the classification is uncertain. Retake the photo in better light and verify the result before using it.</p>}
        <section className="space-y-2" aria-label="Class probabilities">
          <h3 className="font-semibold text-ink">Class probabilities</h3>
          {Object.entries(probabilities).map(([name, value]) => (
            <div key={name} className="space-y-1">
              <div className="flex justify-between gap-2 text-sm">
                <span className="capitalize text-ink">{name}</span>
                <span className="font-mono text-ink">{percent.format(value)}</span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-ocean-900">
                <div className="h-full rounded-full bg-brand-2" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
              </div>
            </div>
          ))}
        </section>
        <section>
          <h3 className="font-semibold text-ink">{telemetry ? 'Assessment with simulated environmental telemetry' : 'Image-only assessment'}</h3>
          {telemetry ? (
            <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">Degree Heating Weeks (DHW)</dt><dd className="font-mono">{telemetry.dhw ?? '--'}</dd></div>
              <div><dt className="text-muted">SST anomaly</dt><dd className="font-mono">{telemetry.sst_anomaly == null ? '--' : `${telemetry.sst_anomaly} °C`}</dd></div>
              <div><dt className="text-muted">Data source</dt><dd className="font-semibold uppercase">{telemetry.source ?? 'Unavailable'}</dd></div>
            </dl>
          ) : <p className="mt-1 text-sm text-muted">Environmental telemetry is unavailable. The assessment uses image information only.</p>}
        </section>
        {[['Explanation', explanation], ['Recommended actions', recommended_actions]].map(([heading, items]) => (
          <section key={heading}>
            <h3 className="font-semibold text-ink">{heading}</h3>
            {items.length ? <ul className="mt-1 list-disc space-y-1 ps-5 text-sm text-muted">{items.map((item, index) => <li key={index}>{formatExplanation(item)}</li>)}</ul>
              : <p className="mt-1 text-sm text-muted">None returned for this scan.</p>}
          </section>
        ))}
        <dl className="space-y-1 border-t border-border pt-4 text-xs text-muted">
          <div><dt className="inline">Model version </dt><dd className="inline font-mono text-ink">{model_version}</dd></div>
          <div><dt className="inline">Backend latency (decode through risk fusion) </dt><dd className="inline font-mono text-ink">{latency_ms == null ? '--' : `${latency_ms} ms`}</dd></div>
        </dl>
        <p className="text-sm text-muted">AI-assisted assessment. Field verification is recommended before conservation decisions.</p>
        <div className="flex flex-wrap gap-2">
          <PredictionDownload id={prediction_id} />
          <Button type="button" variant="secondary" onClick={onReset}>Start another scan</Button>
          <Button to="/history" variant="ghost">Scan History</Button>
        </div>
      </div>
    </Card>
  )
}
