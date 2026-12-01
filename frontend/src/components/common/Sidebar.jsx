import { useEffect, useState } from 'react'
import {
  BarChart3,
  ScanLine,
  History,
  BellRing,
  FileText,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Settings,
  Ship,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import BrandLogo from './BrandLogo.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { alertService } from '../../services/alertService.js'

const items = [
  { to: '/dashboard', label: 'Command center', icon: LayoutDashboard },
  { to: '/coral-scan', label: 'Coral Scan', icon: ScanLine },
  { to: '/history', label: 'Scan History', icon: History },
  { to: '/reefs', label: 'Reef intelligence', icon: Map },
  { to: '/missions', label: 'Mission planner', icon: Ship },
  { to: '/teams', label: 'Response teams', icon: Users },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/alerts', label: 'Alerts', icon: BellRing, badgeKey: 'alerts' },
]

export default function Sidebar() {
  const { clearSession, user } = useAuth()
  const navigate = useNavigate()
  const [alertCount, setAlertCount] = useState(0)
  const [alertStatus, setAlertStatus] = useState('Loading alerts')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    alertService
      .getAll()
      .then(({ data }) => {
        setAlertCount(data?.length ?? 0)
        setAlertStatus('Alerts loaded')
      })
      .catch(() => setAlertStatus('Alerts unavailable'))
  }, [])

  const logout = () => {
    clearSession()
    navigate('/', { replace: true })
  }

  return (
    <>
    <div className="border-b border-border bg-ocean-900 px-4 py-2 lg:hidden">
      <button type="button" aria-expanded={menuOpen} aria-controls="main-sidebar"
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-ink"
        onClick={() => setMenuOpen((open) => !open)}>
        <Menu size={17} aria-hidden="true" /> Menu
      </button>
    </div>
    <aside id="main-sidebar"
      className={`${menuOpen ? 'flex' : 'hidden'} z-40 flex-col border-b border-border bg-ocean-900 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[17.5rem] lg:shrink-0 lg:border-r`}
      onClick={(event) => { if (event.target.closest('a, button')) setMenuOpen(false) }}>
      <div className="border-b border-cyan-400/15 px-6 py-6">
        <NavLink to="/dashboard" className="block transition opacity-95 hover:opacity-100">
          <BrandLogo size="md" />
        </NavLink>
      </div>

      <div className="flex flex-1 flex-col px-4 py-5 overflow-y-auto">
        <p className="eyebrow mb-4 px-3 tracking-widest text-cyan-400/80">Command Navigation</p>
        <nav className="space-y-1.5">
          {items.map(({ to, label, icon: Icon, badgeKey }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `group relative flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-brand/15 text-ink'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brand" />
                  )}
                  <Icon size={18} className={isActive ? 'text-brand' : 'text-muted group-hover:text-brand-2'} />
                  <span className="flex-1 tracking-tight">{label}</span>
                  {badgeKey === 'alerts' && alertCount > 0 && (
                    <span className="grid min-w-5 place-items-center rounded-full border border-border bg-surface-2 px-1.5 py-0.5 text-[11px] font-mono font-bold text-ink">
                      {alertCount > 99 ? '99+' : alertCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-4 pt-6">
          <div className="rounded-2xl border border-cyan-400/15 bg-slate-900/60 p-3.5 backdrop-blur-md">
            <p className="text-xs font-mono font-semibold text-slate-200">{alertStatus}</p>
            {user?.email && <p className="mt-2 break-all text-xs text-muted">{user.email}</p>}
          </div>

          <div className="space-y-1 border-t border-cyan-400/15 pt-4">
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <ShieldCheck size={18} className="text-cyan-400/80" />
              Profile & Access
            </NavLink>
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Settings size={18} className="text-cyan-400/80" />
              System Settings
            </NavLink>
            <button
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-200"
            >
              <LogOut size={18} className="text-rose-400/80" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </aside>
    </>
  )
}
