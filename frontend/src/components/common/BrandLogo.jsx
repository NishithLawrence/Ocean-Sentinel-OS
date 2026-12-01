import oceanGuardian from '../../assets/ocean-guardian.png'

export default function BrandLogo({ size = 'md', showText = true, className = '' }) {
  const sizes = {
    sm: { full: 'w-28', icon: 'size-9' },
    md: { full: 'w-[200px]', icon: 'size-11' },
    lg: { full: 'w-[250px]', icon: 'size-14' },
    xl: { full: 'w-72', icon: 'size-20' },
  }
  const selected = sizes[size] ?? sizes.md

  if (showText) {
    return (
      <img
        src={oceanGuardian}
        alt="Ocean Sentinel OS"
        className={`${selected.full} h-auto max-w-full object-contain ${className}`}
      />
    )
  }

  return (
    <img
      src="/favicon.png"
      alt="Ocean Sentinel OS"
      className={`${selected.icon} shrink-0 object-contain ${className}`}
    />
  )
}
