import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  clearStoredSession,
  getStoredSession,
  getTokenExpiryMs,
  saveSession,
} from '../utils/tokenStorage.js'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(
    () => getStoredSession()
  )

  const clearSession = useCallback(() => {
    clearStoredSession()
    setSessionState({ token: null, user: null })
  }, [])

  const setSession = useCallback(
    ({ accessToken, user = null }) => {
      saveSession(accessToken, user)
      setSessionState({ token: accessToken, user })
    },
    []
  )

  useEffect(() => {
    if (!session.token) return undefined
    const msLeft = getTokenExpiryMs(session.token) - Date.now()
    if (!Number.isFinite(msLeft)) return undefined
    if (msLeft <= 0) {
      clearSession()
      return undefined
    }
    const timer = setTimeout(
      clearSession,
      Math.min(msLeft, 2_147_483_647)
    )
    return () => clearTimeout(timer)
  }, [session.token, clearSession])

  const value = useMemo(
    () => ({
      token: session.token,
      user: session.user,
      isAuthenticated: Boolean(session.token),
      setSession,
      clearSession,
    }),
    [session, setSession, clearSession]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
