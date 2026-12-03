import apiClient from './apiClient.js'
import { healthUrl } from './healthUrl.js'

export function wakeBackend() {
  const url = healthUrl(apiClient.defaults.baseURL, window.location.origin)
  return fetch(url, {
    method: 'GET',
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined)
}
