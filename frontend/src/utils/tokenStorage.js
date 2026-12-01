const TOKEN_KEY = 'access_token'
const USER_KEY = 'access_user'

function store() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function decodePayload(token) {
  try {
    const base64 = token.split('.')[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    )
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

export function getTokenExpiryMs(token) {
  const payload = decodePayload(token)
  return payload?.exp ? payload.exp * 1000 : Infinity
}

export function isTokenExpired(token) {
  return getTokenExpiryMs(token) <= Date.now()
}

export function clearStoredSession() {
  const s = store()
  try {
    s?.removeItem(TOKEN_KEY)
    s?.removeItem(USER_KEY)
    window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable */
  }
}

export function getToken() {
  const s = store()
  const token = s?.getItem(TOKEN_KEY) ?? null
  if (!token) return null
  if (isTokenExpired(token)) {
    clearStoredSession()
    return null
  }
  return token
}

export function getStoredSession() {
  const token = getToken()
  if (!token) return { token: null, user: null }
  let user = null
  try {
    user = JSON.parse(store()?.getItem(USER_KEY) ?? 'null')
  } catch {
    user = null
  }
  return { token, user }
}

export function saveSession(token, user = null) {
  const s = store()
  try {
    s?.setItem(TOKEN_KEY, token)
    s?.setItem(USER_KEY, JSON.stringify(user))
    window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable: session lives in memory only */
  }
}
