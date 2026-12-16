// Shared map settings (kept out of component files so React fast refresh keeps working)

export interface LatLng {
  lat: number
  lng: number
}

// Bharatpur, Chitwan: where the pilot starts
export const BHARATPUR: [number, number] = [27.6833, 84.4333]

// Keep the map (and pins) inside Nepal, matching the backend's check
export const NEPAL_BOUNDS: [[number, number], [number, number]] = [[26.3, 80.0], [30.5, 88.3]]

// Roughly the middle of Nepal, zoomed out to show the whole country
export const NEPAL_CENTER: [number, number] = [28.3, 84.1]

export const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

