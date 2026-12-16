import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, TileLayer } from 'react-leaflet'
import { STATUS_COLORS } from '../lib/labels'
import { OSM_ATTRIBUTION, OSM_TILES } from '../lib/map'
import type { Status } from '../types'

interface Props {
  latitude: string
  longitude: string
  status: Status
}

/** A small map showing where one issue is. Loaded lazily by the case page. */
export function IssueLocationMap({ latitude, longitude, status }: Props) {
  const position: [number, number] = [Number(latitude), Number(longitude)]
  return (
    <MapContainer center={position} zoom={15} scrollWheelZoom={false} className="h-56 w-full rounded-md">
      <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} />
      <CircleMarker center={position} radius={10}
        pathOptions={{ color: '#ffffff', weight: 3, fillColor: STATUS_COLORS[status], fillOpacity: 1 }} />
    </MapContainer>
  )
}
