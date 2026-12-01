
export default function Card({ title, eyebrow, children, className = '', action }) {
  return <section className={`surface min-w-0 rounded-3xl p-5 sm:p-6 ${className}`}><>{(title || eyebrow || action) && <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div>{eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}{title && <h2 className="text-base font-semibold tracking-tight text-white">{title}</h2>}</div>{action}</div>}</>{children}</section>
}
