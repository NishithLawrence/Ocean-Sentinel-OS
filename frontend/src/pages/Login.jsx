import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import BrandLogo from '../components/common/BrandLogo.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { authService } from '../services/authService.js'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, setSession } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const requested = location.state?.from?.pathname
  const target =
    requested && requested !== '/' && requested !== '/login'
      ? requested
      : '/dashboard'

  if (isAuthenticated) return <Navigate to={target} replace />
  if (location.pathname === '/') return <Navigate to="/login" replace />

  const submit = async (event) => {
    event.preventDefault()
    if (!email.trim() || !password) return setError('Email and password are required.')
    setLoading(true)
    setError('')
    try {
      const { data } = await authService.login({ email: email.trim(), password })
      setSession({ accessToken: data.access_token, user: data.user ?? null })
      navigate(target, { replace: true })
    } catch (requestError) {
      const detail = requestError.response?.data?.detail
      const errorMessage = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail[0]?.msg ?? 'Validation error.'
          : requestError.message || 'Secure sign-in could not be completed.'
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-5">

      <section
        className="surface relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] md:grid-cols-[1.1fr_.9fr]"
      >
        <div className="relative hidden min-h-150 flex-col justify-between border-r border-cyan-100/10 p-10 md:flex">
          <div className="relative">
            <div className="mb-12">
              <BrandLogo size="lg" />
            </div>
            <p className="eyebrow">Marine intelligence platform</p>
            <h1 className="mt-4 max-w-md text-5xl font-semibold tracking-[-.06em] text-white">
              Protecting the world&apos;s{' '}
              <span className="text-brand-2">
                living ocean.
              </span>
            </h1>
            <p className="mt-6 max-w-sm text-muted">
              Ocean Sentinel OS — a secure decision layer for conservation agencies, response teams, and marine
              intelligence operations.
            </p>
          </div>
          <div className="relative rounded-2xl border border-cyan-100/10 bg-cyan-300/5 p-5 text-sm text-ink">
            Academic demonstration · Sign in with an authorized account
          </div>
        </div>

        <div className="flex min-w-0 items-center p-5 sm:p-10">
          <div className="w-full">
            <div className="mb-8 md:hidden">
              <BrandLogo size="md" />
            </div>
            <p className="eyebrow">Secure access</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Welcome back</h2>
            <p className="mt-2 text-sm text-muted">Sign in to access the Ocean Sentinel OS command center.</p>

            <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
              <label className="block text-sm font-medium text-slate-200">
                Work email
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-cyan-100/15 bg-ocean-900 px-3 focus-within:border-brand-2">
                  <Mail size={17} className="text-cyan-300" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    placeholder="name@organization.org"
                    className="w-full bg-transparent py-3 placeholder:text-muted"
                  />
                </div>
              </label>

              <label className="block text-sm font-medium text-slate-200">
                Password
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-cyan-100/15 bg-ocean-900 px-3 focus-within:border-brand-2">
                  <LockKeyhole size={17} className="text-cyan-300" />
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    className="w-full bg-transparent py-3"
                  />
                </div>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">
                  {error}
                </p>
              )}

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? 'Authenticating…' : (
                  <>
                    Enter command center <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>
      </section>
    </main>
  )
}
