import { useEffect, useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PredictionResult from '../components/prediction/PredictionResult.jsx'
import { usePredictionSites } from '../hooks/usePredictionSites.js'
import { predictionError, predictionMockEnabled, predictionService, validateScanFile } from '../services/predictionService.js'

export default function CoralScan() {
  const { sites, loading, error: sitesError, retry } = usePredictionSites()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [decodedUrl, setDecodedUrl] = useState(null)
  const [siteId, setSiteId] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [slow, setSlow] = useState(false)
  const pending = useRef(null)
  const picker = useRef(null)

  useEffect(() => {
    if (!file) return undefined
    const url = URL.createObjectURL(file)
    setPreview({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => () => {
    pending.current?.controller.abort()
    clearTimeout(pending.current?.timer)
  }, [])

  const currentPreview = preview?.file === file && file ? preview.url : null
  const validSite = sites.some((site) => String(site.id) === siteId)
  const ready = currentPreview && currentPreview === decodedUrl && validSite && !uploading

  function notify(message) {
    setError(message)
    toast.error(message)
  }

  function reset() {
    if (picker.current) picker.current.value = ''
    setFile(null)
    setPreview(null)
    setDecodedUrl(null)
    setResult(null)
    setError('')
  }

  function selectFile(files) {
    if (pending.current || !files?.length) return
    const count = files.length
    const selected = files[0]
    reset()
    if (count > 1) {
      notify('Choose one coral image at a time.')
      return
    }
    const message = validateScanFile(selected)
    if (message) notify(message)
    else setFile(selected)
  }

  async function submit(event) {
    event.preventDefault()
    if (pending.current || result) return
    const validation = validateScanFile(file)
    if (validation) { notify(validation); return }
    if (!validSite) { notify('Select a reef site before starting the scan.'); return }
    if (!ready) return

    const controller = new AbortController()
    const timer = window.setTimeout(() => setSlow(true), 5000)
    pending.current = { controller, timer }
    setUploading(true)
    setSlow(false)
    setError('')
    try {
      const prediction = await predictionService.predict(file, siteId, controller.signal)
      if (!controller.signal.aborted) setResult(prediction)
    } catch (failure) {
      const message = await predictionError(failure, 'scan')
      if (!controller.signal.aborted) {
        if (failure.response?.status === 404) {
          setSiteId('')
          retry()
        }
        notify(message)
      }
    } finally {
      clearTimeout(timer)
      pending.current = null
      if (!controller.signal.aborted) {
        setSlow(false)
        setUploading(false)
      }
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Coral Scan</h1>
          <p className="page-subtitle">Upload a coral photograph to assess its condition and environmental risk.</p>
        </div>
        <Button to="/history" variant="secondary">Scan History</Button>
      </header>
      {predictionMockEnabled && <p role="status" className="surface p-3 text-sm font-bold text-ink">MOCK DATA — TEST ONLY</p>}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Coral photograph">
          <form className="space-y-4" onSubmit={submit} aria-busy={uploading}>
            <div
              className={`rounded-xl border border-dashed p-4 ${dragging ? 'border-focus bg-ocean-800' : 'border-control-border'}`}
              onDragOver={(event) => { event.preventDefault(); if (!uploading) setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                selectFile(event.dataTransfer.files)
              }}
            >
              <ImagePlus aria-hidden="true" size={22} className="text-brand-2" />
              <p className="mt-2 text-sm font-semibold text-ink">Choose or drop an image</p>
              <p id="scan-file-help" className="mb-2 mt-1 text-xs text-muted">JPG, JPEG or PNG. Maximum 5 MB (5,242,880 bytes).</p>
              <input id="scan-file" ref={picker} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                aria-describedby="scan-file-help" disabled={uploading}
                className="peer sr-only"
                onChange={(event) => selectFile(event.target.files)} />
              <label htmlFor="scan-file" className="inline-flex cursor-pointer rounded-lg border border-control-border bg-ocean-800 px-3 py-2 text-sm font-semibold text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
                {file ? 'Replace image' : 'Choose image'}
              </label>
            </div>
            {currentPreview && (
              <div className="space-y-2">
                <img key={currentPreview} src={currentPreview} alt={`Preview of selected coral photograph: ${file.name}`}
                  className="h-48 w-full rounded-xl bg-ocean-900 object-contain"
                  onLoad={() => setDecodedUrl(currentPreview)}
                  onError={() => { reset(); notify('This image could not be opened. Export it as JPEG or PNG and try again.') }} />
                <p className="break-all text-sm text-ink">{file.name} <span className="font-mono text-xs text-muted">({file.size.toLocaleString()} bytes)</span></p>
                <Button type="button" variant="ghost" disabled={uploading} onClick={() => { reset(); picker.current?.focus() }}>Remove image</Button>
              </div>
            )}
            <div>
              <label htmlFor="scan-site" className="mb-2 block text-sm font-semibold text-ink">Reef site</label>
              <select id="scan-site" className="field" value={validSite ? siteId : ''} disabled={uploading || !sites.length}
                onChange={(event) => { setSiteId(event.target.value); setResult(null); setError('') }}>
                <option value="">Select a reef site</option>
                {sites.map((site) => <option key={site.id} value={site.id}>{site.reef_name}{site.country ? ` · ${site.country}` : ''}</option>)}
              </select>
              {loading && <p role="status" className="mt-2 text-sm text-muted">Loading sites…</p>}
              {sitesError && <div className="mt-2 space-y-2"><p role="alert" className="text-sm text-ink">{sitesError}</p><Button type="button" variant="secondary" onClick={retry}>Retry sites</Button></div>}
              {!loading && !sitesError && !sites.length && (
                <p className="mt-2 text-sm text-muted">Add a reef site in <Link className="text-brand-2 underline" to="/reefs">Reef intelligence</Link> before scanning.</p>
              )}
            </div>
            {error && <p role="alert" className="rounded-lg border border-risk-critical p-3 text-sm text-ink">{error}</p>}
            <Button type="submit" disabled={!ready || Boolean(result)}>{uploading ? 'Analyzing coral image…' : 'Analyze coral image'}</Button>
          </form>
          {uploading && (
            <p role="status" className="mt-3 text-sm text-muted">
              {slow ? 'Possible delay: The server is waking up (free hosting). This can take up to a minute.' : 'Analyzing coral image…'}
            </p>
          )}
        </Card>
        {result && <PredictionResult key={result.prediction_id} result={result} onReset={() => { reset(); picker.current?.focus() }} />}
      </div>
    </div>
  )
}
