import { UserRound } from 'lucide-react'
import Card from '../components/common/Card.jsx'
import { useAuth } from '../hooks/useAuth.js'

export default function Profile() {
  const { user } = useAuth()
  const rows = [
    ['Name', user?.full_name ?? 'Not available'],
    ['Role', user?.role ?? 'Not available'],
    ['Email', user?.email ?? 'Not available'],
    ['Organization', user?.organization ?? 'Not available'],
  ]

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <p className="eyebrow">Identity & access</p>
        <h1 className="page-title mt-1">Profile</h1>
        <p className="page-subtitle">Account details returned by the signed-in session.</p>
      </div>
      <div className="grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
        <Card className="flex flex-col items-center justify-center text-center">
          <div className="grid size-24 place-items-center rounded-[2rem] bg-brand text-ocean-950"><UserRound size={38} aria-hidden="true" /></div>
          <h2 className="mt-5 break-words text-xl font-semibold text-white">{user?.full_name ?? user?.email ?? 'Signed-in account'}</h2>
          <p className="mt-1 text-sm text-cyan-200">{user?.role ?? 'Role unavailable'}</p>
        </Card>
        <Card title="Account details" eyebrow="Current session">
          <dl className="divide-y divide-cyan-100/8">
            {rows.map(([label, value]) => (
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-4" key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0 break-all text-sm font-medium text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-muted">Profile editing, password changes and remote session management are not available in this demo.</p>
        </Card>
      </div>
    </div>
  )
}
