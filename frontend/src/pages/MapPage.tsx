import { latLngBounds } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { Link } from 'react-router'
import { listIssues } from '../api/issues'
import { StatusBadge } from '../components/StatusBadge'
import { ErrorBox, Loading } from '../components/States'
import { useApi, usePageTitle } from '../lib/hooks'
import { CATEGORIES, STATUSES, STATUS_COLORS } from '../lib/labels'
import { NEPAL_BOUNDS, NEPAL_CENTER, OSM_ATTRIBUTION, OSM_TILES } from '../lib/map'
import type { Category, IssueSummary, Status } from '../types'

/** Public map of every issue in Nepal. Pin colour = status; the legend doubles as a filter. */
export function MapPage() {
  usePageTitle('Issue map')
  const { data: issues, error, reload } = useApi('map-issues', () => listIssues())
  const [hidden, setHidden] = useState<Status[]>([])
  const [category, setCategory] = useState<Category | ''>('')

  // useMemo: only recompute when the data or filters change, not on every render
  const visible = useMemo(
    () => (issues ?? []).filter((i) => !hidden.includes(i.status) && (!category || i.category === category)),
    [issues, hidden, category],
  )
  const counts = useMemo(() => {
    const c = {} as Record<Status, number>
    for (const i of issues ?? []) c[i.status] = (c[i.status] ?? 0) + 1
    return c
  }, [issues])

  const toggle = (status: Status) =>
    setHidden((h) => (h.includes(status) ? h.filter((s) => s !== status) : [...h, status]))

  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!issues) return <Loading text="Loading map…" />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl">Issue map</h1>
          <p className="text-sm text-slate-600">
            {visible.length} of {issues.length} issues shown. Click a pin for details.
          </p>
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value as Category | '')} aria-label="Category"
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      {/* Legend: click a status to hide/show its pins */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show or hide statuses">
        {STATUSES.map(({ value, label }) => {
          const off = hidden.includes(value)
          return (
            <button key={value} type="button" onClick={() => toggle(value)} aria-pressed={!off}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                off ? 'border-slate-200 bg-slate-50 text-slate-400 line-through' : 'border-slate-300 bg-white text-slate-700'}`}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: off ? '#cbd5e1' : STATUS_COLORS[value] }} />
              {label} <span className="text-slate-400">{counts[value] ?? 0}</span>
            </button>
          )
        })}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200">
        <MapContainer center={NEPAL_CENTER} zoom={7} minZoom={6} maxBounds={NEPAL_BOUNDS} maxBoundsViscosity={0.8}
          className="h-[70vh] min-h-96 w-full">
          <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} />
          <FitToIssues issues={issues} />
          {visible.map((issue) => <IssuePin key={issue.id} issue={issue} />)}
        </MapContainer>
      </div>
    </div>
  )
}

function IssuePin({ issue }: { issue: IssueSummary }) {
  return (
    <CircleMarker center={[Number(issue.latitude), Number(issue.longitude)]} radius={9}
      pathOptions={{ color: '#ffffff', weight: 2, fillColor: STATUS_COLORS[issue.status], fillOpacity: 0.95 }}>
      {/* react-leaflet renders popup content with React, so <Link> works inside it */}
      <Popup minWidth={220}>
        {/* Leaflet's own CSS sets margins on <p> and colours <a>; the "!" makes our classes win */}
        <div className="flex flex-col items-start gap-1.5 [&_p]:m-0!">
          {issue.thumbnail && <img src={issue.thumbnail} alt="" className="h-28 w-full rounded object-cover" />}
          <p className="font-mono text-xs text-slate-500">{issue.case_id}</p>
          <p className="text-sm leading-snug font-semibold text-slate-900">{issue.title}</p>
          <StatusBadge status={issue.status} label={issue.status_label} />
          <p className="text-xs text-slate-500">{issue.area}</p>
          <Link to={`/issues/${issue.case_id}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600!">
            Open case <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </Popup>
    </CircleMarker>
  )
}

/** Once the issues load, zoom the map so that all of them fit on screen. */
function FitToIssues({ issues }: { issues: IssueSummary[] }) {
  const map = useMap()
  useEffect(() => {
    if (issues.length === 0) return
    const bounds = latLngBounds(issues.map((i) => [Number(i.latitude), Number(i.longitude)]))
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 })
  }, [issues, map])
  return null
}
