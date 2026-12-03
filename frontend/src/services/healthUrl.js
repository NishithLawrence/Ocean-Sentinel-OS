export function healthUrl(apiBaseUrl, pageOrigin) {
  const url = new URL(apiBaseUrl, pageOrigin)
  url.pathname = `${url.pathname.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '')}/health`
  url.search = ''
  url.hash = ''
  return url.href
}
