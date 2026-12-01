import { useId } from 'react'
import { X } from 'lucide-react'

export default function Modal({ title, children, onClose }) {
  const titleId = useId()
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ocean-950/80 p-4">
      <section className="surface max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl p-6"
        role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2 id={titleId} className="font-semibold text-ink">{title}</h2>
          {onClose && <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded p-1 text-muted hover:text-ink"><X /></button>}
        </div>
        {children}
      </section>
    </div>
  )
}
