import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import LoadingSpinner from '../components/common/LoadingSpinner.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import Table from '../components/common/Table.jsx'
import PredictionDownload from '../components/prediction/PredictionDownload.jsx'
import { usePredictionSites } from '../hooks/usePredictionSites.js'
import { predictionError, predictionMockEnabled, predictionService } from '../services/predictionService.js'

const PAGE_SIZE = 10
const emptyFilters = { site_id: '', from: '', to: '' }
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })

function formatDate(value) {
  const date = new Date(value ?? NaN)
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : 'Unavailable'
}

export default function ScanHistory() {
  const { sites, loading: sitesLoading, error: sitesError, retry: retrySites } = usePredictionSites()
  const [filters, setFilters] = useState(emptyFilters)
  const [query, setQuery] = useState({ filters: emptyFilters, offset: 0 })
  const [data, setData] = useState(null)
  const [failure, setFailure] = useState('')
  const [filterError, setFilterError] = useState('')
  const activeRequest = useRef(null)
  const { offset } = query

  useEffect(() => {
    const controller = new AbortController()
    activeRequest.current = controller
    predictionService.getHistory({ ...query.filters, limit: PAGE_SIZE + 1, offset: query.offset }, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return
        if (!rows.length && query.offset > 0) {
          setQuery({ ...query, offset: query.offset - PAGE_SIZE })
        } else {
          setData(rows)
        }
      })
      .catch(async (error) => {
        const message = await predictionError(error)
        if (!controller.signal.aborted) {
          setFailure(message)
          toast.error(message)
        }
      })
    return () => {
      controller.abort()
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }, [query])

  function load(nextFilters, nextOffset = 0) {
    activeRequest.current?.abort()
    setData(null)
    setFailure('')
    setQuery({ filters: nextFilters, offset: nextOffset })
  }

  function apply(event) {
    event.preventDefault()
    if (filters.from && filters.to && filters.from > filters.to) {
      const message = 'From date must be on or before To date.'
      setFilterError(message)
      toast.error(message)
      return
    }
    setFilterError('')
    load(filters)
  }

  function clear() {
    setFilters(emptyFilters)
    setFilterError('')
    load(emptyFilters)
  }

  function update(event) {
    setFilters((previous) => ({ ...previous, [event.target.name]: event.target.value }))
    setFilterError('')
  }

  const filtered = Object.values(query.filters).some(Boolean)
  const siteNames = new Map(sites.map((site) => [site.id, site.reef_name]))
  const rows = data?.slice(0, PAGE_SIZE)

  return (
    <div className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="page-title">Scan History</h1><p className="page-subtitle">Review previous coral assessments and download their reports.</p></div>
        <Button to="/coral-scan">Coral Scan</Button>
      </header>
      {predictionMockEnabled && <p role="status" className="surface p-3 text-sm font-bold text-ink">MOCK DATA — TEST ONLY</p>}
      <Card title="Filter scans">
        <form className="space-y-3" onSubmit={apply}>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="min-w-0 text-sm font-semibold text-ink">Reef site
              <select name="site_id" className="field mt-1" value={filters.site_id} onChange={update} disabled={sitesLoading || Boolean(sitesError)}>
                <option value="">All sites</option>
                {sites.map((site) => <option key={site.id} value={site.id}>{site.reef_name}</option>)}
              </select>
            </label>
            <label className="min-w-0 text-sm font-semibold text-ink">From date (UTC)
              <input name="from" type="date" className="field mt-1" value={filters.from} onChange={update} />
            </label>
            <label className="min-w-0 text-sm font-semibold text-ink">To date (UTC)
              <input name="to" type="date" className="field mt-1" value={filters.to} onChange={update} />
            </label>
          </div>
          {sitesError && <div className="space-y-2"><p role="alert" className="text-sm text-ink">Site names unavailable. {sitesError}</p><Button type="button" variant="secondary" onClick={retrySites}>Retry sites</Button></div>}
          {filterError && <p role="alert" className="text-sm font-semibold text-ink">{filterError}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary">Apply filters</Button>
            <Button type="button" variant="ghost" onClick={clear}>Clear filters</Button>
          </div>
        </form>
      </Card>
      {failure ? (
        <Card title="Scan history unavailable">
          <p role="alert" className="mb-3 text-sm text-ink">{failure}</p>
          <Button type="button" variant="secondary" onClick={() => load(query.filters, offset)}>Retry history</Button>
        </Card>
      ) : !rows ? <LoadingSpinner label="Loading scan history…" /> : !rows.length ? (
        <Card>
          <EmptyState title={filtered ? 'No scans match your filters' : 'No scans yet'}
            description={filtered ? 'Clear the filters to see all available scans.' : 'Analyze a coral photograph to create your first scan.'} />
          <div className="mt-3 flex justify-center">
            {filtered ? <Button type="button" variant="secondary" onClick={clear}>Clear filters</Button> : <Button to="/coral-scan">Coral Scan</Button>}
          </div>
        </Card>
      ) : (
        <Card title="Saved scans">
          <Table columns={['Date and time (UTC)', 'Reef site', 'Predicted class', 'Confidence', 'Risk', 'PDF report']}>
            {rows.map((row) => (
              <tr key={row.prediction_id}>
                <td className="px-4 py-3 font-mono text-xs">{formatDate(row.created_at)}</td>
                <td className="px-4 py-3">{siteNames.get(row.site_id) ?? `Site #${row.site_id}`}</td>
                <td className="px-4 py-3">
                  <span className="capitalize">{row.class}</span>
                  {row.model_version === 'stub' && <p className="mt-1 text-xs font-semibold text-ink">STUB MODEL — TEST ONLY</p>}
                </td>
                <td className="px-4 py-3 font-mono">{Number.isFinite(row.confidence) ? percent.format(row.confidence) : '--'}</td>
                <td className="px-4 py-3"><RiskBadge level={row.risk} /></td>
                <td className="px-4 py-3"><PredictionDownload id={row.prediction_id} /></td>
              </tr>
            ))}
          </Table>
          <nav aria-label="Scan history pagination" className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="secondary" disabled={offset === 0} onClick={() => load(query.filters, offset - PAGE_SIZE)}>Previous</Button>
            <p className="text-sm text-muted">Page <span className="font-mono text-ink">{offset / PAGE_SIZE + 1}</span></p>
            <Button type="button" variant="secondary" disabled={data.length <= PAGE_SIZE} onClick={() => load(query.filters, offset + PAGE_SIZE)}>Next</Button>
          </nav>
        </Card>
      )}
    </div>
  )
}
