import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import EmptyState from '../common/EmptyState.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { healthStatus, presentRisk } from '../dashboard/dashboardUtils.js'

const tileKey = import.meta.env.VITE_CARTO_BASEMAP_KEY
const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, &copy; <a href="https://carto.com/attribution/">CARTO</a>'
const markerStyles = {
  Low: ['L', 'var(--risk-low)'], Moderate: ['M', 'var(--risk-moderate)'],
  High: ['H', 'var(--risk-high)'], Critical: ['!', 'var(--risk-critical)'],
  Unknown: ['?', 'var(--muted)'],
}

function FitBounds({ reefs }) {
  const map = useMap()
  const points = useMemo(
    () => reefs.filter((r) => r.latitude != null && r.longitude != null).map((r) => [r.latitude, r.longitude]),
    [reefs],
  )
  useEffect(() => {
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 6, { animate: false })
      return
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 8, animate: false })
  }, [map, points])
  return null
}

function reefIcon(level) {
  const [symbol, color] = markerStyles[level]
  return L.divIcon({
    className: 'reef-marker',
    html: `<span style="background:${color};border-radius:inherit;width:100%;text-align:center">${symbol}</span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })
}

export default function MarineMap({ reefs = [], height = 'h-80', onSelectReef, selectedReefId }) {
  const validReefs = reefs.filter((r) => r.latitude != null && r.longitude != null)

  if (validReefs.length === 0) {
    return (
      <EmptyState
        title="No reef coordinates"
        description="Reef markers appear once latitude and longitude are recorded."
      />
    )
  }

  const center = [validReefs[0].latitude, validReefs[0].longitude]
  const levels = [...new Set(validReefs.map((reef) => presentRisk(reef.priority_level)))]

  return (
    <div className="reef-map min-w-0 space-y-2">
      {!tileKey && <p className="text-xs text-muted">Map background unavailable. Reef markers remain available.</p>}
      <div className={`${height} overflow-hidden rounded-2xl border border-border`}>
      <MapContainer center={center} zoom={3} scrollWheelZoom={false} zoomAnimation={false} fadeAnimation={false}
        markerZoomAnimation={false} inertia={false} className="z-0 h-full w-full !bg-ocean-900">
        {tileKey && <TileLayer attribution={attribution}
          url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=${encodeURIComponent(tileKey)}`} />}
        <FitBounds reefs={validReefs} />
        {validReefs.map((reef) => (
          <Marker
            key={reef.id}
            position={[reef.latitude, reef.longitude]}
            icon={reefIcon(presentRisk(reef.priority_level))}
            alt={`${reef.reef_name}: ${presentRisk(reef.priority_level)} risk`}
            title={`${reef.reef_name}: ${presentRisk(reef.priority_level)} risk`}
            zIndexOffset={reef.id === selectedReefId ? 100 : 0}
            eventHandlers={{
              click: () => {
                if (onSelectReef) onSelectReef(reef)
              },
            }}
          >
            <Tooltip>{reef.reef_name} · {presentRisk(reef.priority_level)}</Tooltip>
            <Popup autoPan={false}>
              <div className="min-w-40 text-sm">
                <p className="font-semibold text-ink">{reef.reef_name}</p>
                <p className="text-muted">{reef.country}</p>
                <p className="mt-1 text-ink">Health: {healthStatus(reef.coral_health)}{Number.isFinite(reef.coral_health) ? ` · ${reef.coral_health}%` : ''}</p>
                <RiskBadge level={reef.priority_level} />
                <div className="mt-2 flex flex-col gap-1">
                  {onSelectReef && (
                    <button
                      type="button"
                      onClick={() => onSelectReef(reef)}
                      className="text-left font-medium text-brand-2 hover:underline"
                    >
                      Select Reef AI Assessment
                    </button>
                  )}
                  <Link to={`/reef/${reef.id}`} className="text-brand-2 underline">
                    View full details
                  </Link>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted" aria-label="Map risk legend">
        {levels.map((level) => <RiskBadge key={level} level={level} label={`${markerStyles[level][0]} · ${level}`} />)}
      </div>
    </div>
  )
}

