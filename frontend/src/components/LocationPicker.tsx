import type { Map as LeafletMap } from 'leaflet'
import 'leaflet/dist/leaflet.css' // map tiles and controls need Leaflet's own CSS
import { Crosshair, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, useMapEvents } from 'react-leaflet'
import { BHARATPUR, NEPAL_BOUNDS, OSM_ATTRIBUTION, OSM_TILES, type LatLng } from '../lib/map'

/** Listens for clicks on the map. Components inside <MapContainer> can use map hooks. */
function ClickToPlace({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({
    click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }),
  })
  return null
}

interface Props {
  value: LatLng | null
  onChange: (p: LatLng) => void
}

export function LocationPicker({ value, onChange }: Props) {
  const [map, setMap] = useState<LeafletMap | null>(null)
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)

  function useMyLocation() {
    if (!navigator.geolocation) {
      setGpsError('Your browser does not support location.')
      return
    }
    setLocating(true)
    setGpsError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        onChange(p)
        map?.flyTo([p.lat, p.lng], 17)
        setLocating(false)
      },
      (err) => {
        setGpsError(err.code === err.PERMISSION_DENIED
          ? 'Location permission was denied. Tap the map instead.'
          : 'Could not get your location. Tap the map instead.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-md border border-slate-300">
        <MapContainer
          center={BHARATPUR}
          zoom={14}
          maxBounds={NEPAL_BOUNDS}
          minZoom={7}
          ref={setMap}
          className="h-72 w-full cursor-crosshair"
        >
          <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} />
          <ClickToPlace onPick={onChange} />
          {value && (
            <CircleMarker center={[value.lat, value.lng]} radius={10}
              pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#dc2626', fillOpacity: 1 }} />
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">
          {value
            ? <>📍 <span className="font-mono">{value.lat.toFixed(6)}, {value.lng.toFixed(6)}</span></>
            : 'Tap the map where the problem is, or use your location.'}
        </span>
        <button type="button" onClick={useMyLocation} disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 font-medium text-brand-700 ring-1 ring-brand-500 hover:bg-brand-50 disabled:opacity-60">
          {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Crosshair className="h-3.5 w-3.5" aria-hidden />}
          Use my location
        </button>
      </div>
      {gpsError && <p className="text-xs text-red-700">{gpsError}</p>}
    </div>
  )
}
