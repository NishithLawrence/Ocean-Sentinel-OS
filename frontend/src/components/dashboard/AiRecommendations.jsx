import { Bot, Lightbulb } from 'lucide-react'
import Card from '../common/Card.jsx'

export default function AiRecommendations({ recommendations = [] }) {
  return (
    <Card title="Conservation recommendations" eyebrow="Rule-based guidance">
      {recommendations.length === 0 ? (
        <p className="text-sm text-muted">No recommendations for the available data.</p>
      ) : (
        <ul className="space-y-3">
          {recommendations.map((item, index) => (
            <li key={index} className="flex gap-3 rounded-2xl border border-border bg-ocean-800/60 p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                {index === 0 ? <Bot size={16} /> : <Lightbulb size={16} />}
              </span>
              <p className="text-sm leading-6 text-ink">{item}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
