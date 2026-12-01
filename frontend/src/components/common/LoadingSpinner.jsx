import { useEffect, useState } from 'react'

export default function LoadingSpinner({ label = 'Loading…' }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div role="status" className="surface flex min-h-[220px] w-full flex-col items-center justify-center gap-4 rounded-3xl p-8 text-center">
      <span aria-hidden="true" className="size-9 rounded-full border-2 border-border border-t-brand-2 motion-safe:animate-spin" />
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="min-h-10 text-xs text-muted">
        {slow && 'This is taking longer than usual. The server may be starting up.'}
      </p>
    </div>
  )
}
