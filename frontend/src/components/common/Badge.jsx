const styles = {
  success: 'border-risk-low bg-risk-low/10',
  warning: 'border-risk-moderate bg-risk-moderate/10',
  danger: 'border-risk-critical bg-risk-critical/10',
  info: 'border-border bg-ocean-900',
}

export default function Badge({ variant = 'info', children }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold text-ink ${styles[variant] ?? styles.info}`}>{children}</span>
}
