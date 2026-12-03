import { Link } from 'react-router-dom'

const styles = {
  primary: 'bg-cta text-ocean-950 hover:bg-cta-hover active:bg-cta-pressed',
  secondary: 'border border-control-border bg-ocean-800 text-ink hover:border-focus hover:bg-ocean-800/80',
  danger: 'border border-risk-critical bg-ocean-900 text-ink hover:bg-risk-critical/15',
  ghost: 'text-ink hover:bg-ocean-800',
}

export default function Button({ variant = 'primary', className = '', children, to, ...props }) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:border disabled:border-border disabled:bg-ocean-900 disabled:text-muted ${styles[variant] ?? styles.primary} ${className}`
  if (to) return <Link to={to} className={classes} {...props}>{children}</Link>
  return <button className={classes} {...props}>{children}</button>
}
