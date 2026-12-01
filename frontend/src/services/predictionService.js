import apiClient from './apiClient.js'

export const PREDICTION_TIMEOUT_MS = 90_000
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const predictionMockEnabled = import.meta.env.DEV && import.meta.env.VITE_PREDICTION_MOCK === 'true'

const mockSite = { id: 1, reef_name: 'Mock reef for UI testing', country: 'Test fixture' }
let mockHistory = []

export function validateScanFile(file) {
  if (!file) return 'Select an image before starting the scan.'
  const extension = /\.([^.]+)$/.exec(file.name.toLowerCase())?.[1]
  if (!(extension === 'png' && file.type === 'image/png') &&
      !(['jpg', 'jpeg'].includes(extension) && file.type === 'image/jpeg')) {
    return 'Choose a JPG or PNG coral image.'
  }
  if (!file.size) return 'The selected image is empty. Choose another file.'
  if (file.size > MAX_IMAGE_BYTES) return 'Image exceeds the 5 MB limit. Choose a smaller file.'
  return null
}

export const predictionService = {
  async getSites(signal) {
    if (predictionMockEnabled) return [mockSite]
    return (await apiClient.get('/sites', { signal })).data
  },
  async predict(file, siteId, signal) {
    if (predictionMockEnabled) {
      const row = {
        prediction_id: mockHistory.length + 1,
        class: 'healthy',
        confidence: 0.55,
        low_confidence: true,
        probabilities: { healthy: 0.55, bleached: 0.45 },
        telemetry: null,
        risk: 'Moderate',
        explanation: ['Synthetic fixture for testing the result layout.'],
        recommended_actions: [],
        model_version: 'mock-ui',
        latency_ms: null,
      }
      mockHistory = [{ ...row, site_id: Number(siteId), created_at: new Date().toISOString() }, ...mockHistory]
      return row
    }
    const body = new FormData()
    body.append('file', file)
    body.append('site_id', String(siteId))
    return (await apiClient.post('/predict', body, { signal, timeout: PREDICTION_TIMEOUT_MS })).data
  },
  async getHistory({ site_id, from, to, limit, offset }, signal) {
    if (predictionMockEnabled) {
      return mockHistory.filter((row) => {
        const date = row.created_at.slice(0, 10)
        return (!site_id || row.site_id === Number(site_id)) && (!from || date >= from) && (!to || date <= to)
      }).slice(offset, offset + limit)
    }
    const params = { limit, offset, ...(site_id && { site_id }), ...(from && { from }), ...(to && { to }) }
    return (await apiClient.get('/history', { params, signal })).data
  },
  async downloadReport(id, signal) {
    if (predictionMockEnabled) throw new Error('PDF reports are unavailable in mock mode.')
    const { data } = await apiClient.get(`/report/${id}`, { responseType: 'blob', signal })
    if (!(data instanceof Blob) || data.type.split(';')[0] !== 'application/pdf' || await data.slice(0, 5).text() !== '%PDF-') {
      throw new Error('The server did not return a valid PDF. Try downloading the report again.')
    }
    return data
  },
}

const statusMessages = {
  400: 'Invalid or corrupt image. Export it as JPEG or PNG and try again.',
  401: 'Your session expired. Sign in and try again.',
  403: 'You do not have access to this resource.',
  404: 'The selected reef site or report is unavailable.',
  413: 'Image exceeds the 5 MB limit. Choose a smaller file.',
  415: 'Unsupported image type. Choose a JPG or PNG coral image.',
  422: 'Check the selected image, site or filter fields and try again.',
  429: 'Too many requests. Wait up to one minute before trying again.',
  503: 'The model or service is unavailable. Try again later.',
}

export async function predictionError(error, operation) {
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return operation === 'scan'
      ? 'The request took too long. Check Scan History before submitting again, since the scan may already have been saved.'
      : 'The request took too long. Try again.'
  }
  if (!error.response) {
    return error.isAxiosError ? 'Unable to reach the server. Check your connection and try again.' : error.message
  }
  const { status } = error.response
  if (status >= 500) return statusMessages[status] ?? 'The server could not complete the request. Try again later.'
  let body = error.response.data
  if (body instanceof Blob) {
    try { body = JSON.parse(await body.text()) } catch { body = null }
  }
  const detail = typeof body?.detail === 'string' ? body.detail : body?.detail?.[0]?.msg
  const hint = typeof body?.hint === 'string' ? body.hint : null
  if ([401, 403, 429].includes(status)) return statusMessages[status]
  return [detail || statusMessages[status] || 'The request failed.', hint].filter(Boolean).join(' ')
}
