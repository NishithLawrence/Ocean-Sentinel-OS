import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '../common/Button.jsx'
import { predictionError, predictionMockEnabled, predictionService } from '../../services/predictionService.js'

export default function PredictionDownload({ id }) {
  const request = useRef(null)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => () => request.current?.abort(), [])

  async function download() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setDownloading(true)
    setError('')
    try {
      const pdf = await predictionService.downloadReport(id, controller.signal)
      if (controller.signal.aborted) return
      const url = URL.createObjectURL(pdf)
      const link = document.createElement('a')
      link.href = url
      link.download = `ocean-sentinel-scan-${id}.pdf`
      document.body.append(link)
      try { link.click() } finally {
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (failure) {
      const message = await predictionError(failure)
      if (!controller.signal.aborted) {
        setError(message)
        toast.error(message)
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setDownloading(false)
    }
  }

  if (predictionMockEnabled) return <p className="text-xs text-muted">PDF unavailable for mock scans.</p>
  return (
    <div className="max-w-64">
      <Button type="button" variant="secondary" onClick={download} disabled={downloading}>
        <Download size={16} aria-hidden="true" />
        {downloading ? 'Downloading…' : 'Download PDF report'}
      </Button>
      {error && <p role="alert" className="mt-2 whitespace-normal text-xs text-ink">{error}</p>}
    </div>
  )
}
