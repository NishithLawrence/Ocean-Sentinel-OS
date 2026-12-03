import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import BrandLogo from '../components/common/BrandLogo.jsx'
import IntroTransition from '../components/common/IntroTransition.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { authService } from '../services/authService.js'
import { wakeBackend } from '../services/backendWake.js'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, setSession } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingMessage, setLoadingMessage] = useState('Signing in...')
  const [introPhase, setIntroPhase] = useState('idle')
  const submittingRef = useRef(false)
  const suppressRedirectRef = useRef(false)
  const navigationRef = useRef(false)
  const targetRef = useRef('/dashboard')
  const fadeTimerRef = useRef(null)
  const exitTimerRef = useRef(null)
  const hardTimerRef = useRef(null)
  const wakeRequestedRef = useRef(false)
  const loadingTimerRef = useRef(null)
  const slowTimerRef = useRef(null)

  useEffect(() => {
    if (isAuthenticated || wakeRequestedRef.current) return
    wakeRequestedRef.current = true
    void wakeBackend()
  }, [isAuthenticated])

  const clearLoadingTimers = useCallback(() => {
    clearTimeout(loadingTimerRef.current)
    clearTimeout(slowTimerRef.current)
    loadingTimerRef.current = null
    slowTimerRef.current = null
  }, [])

  const requested = location.state?.from?.pathname
  const target =
    requested && requested !== '/' && requested !== '/login'
      ? requested
      : '/dashboard'

  const finishNavigation = useCallback(() => {
    if (navigationRef.current) return
    navigationRef.current = true
    clearTimeout(fadeTimerRef.current)
    clearTimeout(exitTimerRef.current)
    clearTimeout(hardTimerRef.current)
    clearLoadingTimers()
    navigate(targetRef.current, { replace: true })
  }, [navigate, clearLoadingTimers])

  const finishIntro = useCallback(() => {
    if (navigationRef.current || exitTimerRef.current) return
    setIntroPhase('exiting')
    exitTimerRef.current = setTimeout(finishNavigation, 450)
  }, [finishNavigation])

  useEffect(() => () => {
    clearTimeout(fadeTimerRef.current)
    clearTimeout(exitTimerRef.current)
    clearTimeout(hardTimerRef.current)
    clearLoadingTimers()
  }, [clearLoadingTimers])

  if (isAuthenticated && !suppressRedirectRef.current) return <Navigate to={target} replace />
  if (location.pathname === '/') return <Navigate to="/login" replace />

  const submit = async (event) => {
    event.preventDefault()
    if (submittingRef.current || suppressRedirectRef.current) return
    if (!email.trim() || !password) return setError('Email and password are required.')
    submittingRef.current = true
    setLoading(true)
    setLoadingMessage('Signing in...')
    clearLoadingTimers()
    loadingTimerRef.current = setTimeout(() => setLoadingMessage('Connecting to the server...'), 5000)
    slowTimerRef.current = setTimeout(() => setLoadingMessage('The server may be waking up. Please wait.'), 15000)
    setError('')
    try {
      const { data } = await authService.login({ email: email.trim(), password })
      targetRef.current = target
      suppressRedirectRef.current = true
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!reducedMotion) {
        hardTimerRef.current = setTimeout(finishNavigation, 8000)
        setIntroPhase('fading')
      }
      setSession({ accessToken: data.access_token, user: data.user ?? null })
      if (reducedMotion) {
        finishNavigation()
      } else {
        fadeTimerRef.current = setTimeout(() => setIntroPhase('playing'), 400)
      }
    } catch (requestError) {
      clearTimeout(fadeTimerRef.current)
      clearTimeout(hardTimerRef.current)
      suppressRedirectRef.current = false
      submittingRef.current = false
      setIntroPhase('idle')
      const detail = requestError.response?.data?.detail
      const errorMessage = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail[0]?.msg ?? 'Validation error.'
          : requestError.message || 'Secure sign-in could not be completed.'
      setError(errorMessage)
    } finally {
      clearLoadingTimers()
      setLoading(false)
    }
  }

  return (
    <>
    <main
      className="relative grid min-h-screen place-items-center overflow-hidden p-5"
      style={introPhase === 'idle'
        ? undefined
        : {
            opacity: 0,
            transition: 'opacity 400ms ease',
            position: 'fixed',
            inset: 0,
            width: '100%',
            height: '100dvh',
            minHeight: 0,
          }}
      aria-hidden={introPhase !== 'idle'}
      inert={introPhase !== 'idle'}
    >

      <section
        className="surface relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] md:grid-cols-[1.1fr_.9fr]"
      >
        <div className="relative hidden min-h-150 flex-col justify-between border-r border-border p-10 md:flex">
          <div className="relative">
            <div className="mb-12">
              <BrandLogo size="lg" />
            </div>
            <p className="eyebrow">Marine intelligence platform</p>
            <h1 className="mt-4 max-w-md text-5xl font-semibold tracking-[-.06em] text-ink">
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
          <div className="relative rounded-2xl border border-border bg-ocean-800 p-5 text-sm text-ink">
            Academic demonstration · Sign in with an authorized account
          </div>
        </div>

        <div className="flex min-w-0 items-center p-5 sm:p-10">
          <div className="w-full">
            <div className="mb-8 md:hidden">
              <BrandLogo size="md" />
            </div>
            <p className="eyebrow">Secure access</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Welcome back</h2>
            <p className="mt-2 text-sm text-muted">Sign in to access the Ocean Sentinel OS command center.</p>

            <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
              <label className="block text-sm font-medium text-ink">
                Work email
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-control-border bg-ocean-850 px-3 focus-within:border-focus">
                  <Mail size={17} className="text-brand" />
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

              <label className="block text-sm font-medium text-ink">
                Password
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-control-border bg-ocean-850 px-3 focus-within:border-focus">
                  <LockKeyhole size={17} className="text-brand" />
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

              {loading && <p role="status" aria-live="polite" className="text-sm text-muted">{loadingMessage}</p>}

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? 'Signing in...' : (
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
    {(introPhase === 'playing' || introPhase === 'exiting') && (
      <IntroTransition
        exiting={introPhase === 'exiting'}
        onComplete={finishIntro}
        onExited={finishNavigation}
      />
    )}
    </>
  )
}
