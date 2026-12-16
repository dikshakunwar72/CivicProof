import { latLngBounds, type Map as LeafletMap, type Marker as LeafletMarker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ArrowRight, ImageOff, LayoutGrid, Maximize2, MapPin, Radar, Search, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, ZoomControl } from 'react-leaflet'
import { Link } from 'react-router'
import { listIssues } from '../api/issues'
import { PageHeader } from '../components/PageHeader'
import { StatusBadge } from '../components/StatusBadge'
import { ErrorBox, Loading } from '../components/States'
import { useApi, usePageTitle } from '../lib/hooks'
import { CATEGORY_ICONS } from '../lib/icons'
import { useI18n } from '../i18n'
import { CATEGORIES, STATUSES, STATUS_COLORS } from '../lib/labels'
import { NEPAL_BOUNDS, NEPAL_CENTER, OSM_ATTRIBUTION, OSM_TILES } from '../lib/map'
import { issuePin } from '../lib/mapPins'
import type { Category, IssueSummary, Status } from '../types'

const OPEN: Status[] = ['submitted', 'under_review', 'assigned', 'in_progress', 'awaiting_verification', 'disputed']
const position = (i: IssueSummary): [number, number] => [Number(i.latitude), Number(i.longitude)]

/**
 * The public map: every issue across Nepal, linked to a list.
 * Click a list item → the map flies there and opens the case card. Hover → its pin grows.
 */
export function MapPage() {
  const { t, status: statusLabel, category: categoryLabel, num, ago, auto } = useI18n()
  usePageTitle(t('map.title'))
  const { data: issues, error, reload } = useApi('map-issues', () => listIssues())
  const [hidden, setHidden] = useState<Status[]>([])
  const [category, setCategory] = useState<Category | ''>('')
  const [search, setSearch] = useState('')
  const [hovered, setHovered] = useState<number | null>(null)
  const [map, setMap] = useState<LeafletMap | null>(null)
  // Leaflet marker objects by issue id, so the list can open a pin's popup
  const markers = useRef(new Map<number, LeafletMarker>())

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (issues ?? []).filter((i) =>
      !hidden.includes(i.status)
      && (!category || i.category === category)
      && (!q || `${i.title} ${i.area} ${i.case_id}`.toLowerCase().includes(q)))
  }, [issues, hidden, category, search])

  const counts = useMemo(() => {
    const c = {} as Record<Status, number>
    for (const i of issues ?? []) c[i.status] = (c[i.status] ?? 0) + 1
    return c
  }, [issues])

  const fitAll = useCallback((list: IssueSummary[]) => {
    if (!map || list.length === 0) return
    map.flyToBounds(latLngBounds(list.map(position)), { padding: [50, 50], maxZoom: 13, duration: 0.8 })
  }, [map])

  // When the data first arrives (or the map is ready), show all issues
  useEffect(() => {
    if (issues) fitAll(issues)
  }, [issues, fitAll])

  function focus(issue: IssueSummary) {
    if (!map) return
    map.flyTo(position(issue), 15, { duration: 1.2 })
    // Open the card once the flight has finished (opening it earlier would fight the animation)
    map.once('moveend', () => markers.current.get(issue.id)?.openPopup())
    // On phones the map is above the list: scroll back up to it
    if (window.matchMedia('(max-width: 1023px)').matches) {
      map.getContainer().scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const toggle = (status: Status) =>
    setHidden((h) => (h.includes(status) ? h.filter((s) => s !== status) : [...h, status]))

  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!issues) return <Loading text={t('map.loading')} />

  const open = OPEN.reduce((sum, s) => sum + (counts[s] ?? 0), 0)

  return (
    <div className="rise space-y-5">
      {/* Header with live counters */}
      <PageHeader eyebrow={t('map.eyebrow')} icon={Radar} title={t('map.title')}
        subtitle={t('map.subtitle')}
        aside={
          <dl className="flex gap-2">
            <Counter label={t('map.open')} value={open} color="#77c1d6" />
            <Counter label={t('map.disputed')} value={counts.disputed ?? 0} color={STATUS_COLORS.disputed} />
            <Counter label={t('map.verified')} value={counts.verified ?? 0} color={STATUS_COLORS.verified} />
          </dl>
        } />

      {/* Category chips */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('feed.categoryLabel')}>
        <Chip active={!category} onClick={() => setCategory('')} icon={LayoutGrid} label={t('feed.all')} />
        {CATEGORIES.map((c) => (
          <Chip key={c.value} active={category === c.value} onClick={() => setCategory(c.value)}
            icon={CATEGORY_ICONS[c.value]} label={categoryLabel(c.value)} />
        ))}
      </div>

      <div className="grid gap-5 lg:h-[72vh] lg:min-h-[560px] lg:grid-cols-[360px_1fr]">
        {/* Map (first on phones, right on desktop) */}
        <div className="relative h-[60vh] min-h-96 overflow-hidden rounded-3xl shadow-lift ring-1 ring-slate-200 lg:order-2 lg:h-full">
          <MapContainer center={NEPAL_CENTER} zoom={7} minZoom={6} maxBounds={NEPAL_BOUNDS} maxBoundsViscosity={0.8}
            zoomControl={false} ref={setMap} className="cp-muted-map h-full w-full">
            {/* Standard OpenStreetMap tiles, softened with a CSS filter (see index.css) so the coloured pins stand out */}
            <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} />
            <ZoomControl position="bottomright" />
            {visible.map((issue) => (
              <Marker key={issue.id} position={position(issue)} icon={issuePin(issue.status, issue.category, hovered === issue.id)}
                zIndexOffset={hovered === issue.id ? 1000 : 0} title={auto(issue.title)}
                ref={(m) => { if (m) markers.current.set(issue.id, m); else markers.current.delete(issue.id) }}>
                <Popup className="cp-popup" closeButton={false}>
                  <PopupCard issue={issue} />
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {/* Floating controls on top of the map (z-index above Leaflet's panes) */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex items-start justify-between gap-2">
            <span className="pointer-events-auto rounded-full bg-surface/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-md backdrop-blur">
              {t('map.count', { shown: visible.length, total: issues.length })}
            </span>
            <button type="button" onClick={() => fitAll(visible.length ? visible : issues)}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-md backdrop-blur hover:bg-surface">
              <Maximize2 className="h-3.5 w-3.5" aria-hidden /> {t('map.showAll')}
            </button>
          </div>
        </div>

        {/* Side panel: status toggles + linked list */}
        <aside className="card flex min-h-0 flex-col overflow-hidden lg:order-1">
          <div className="space-y-3 border-b border-slate-100 p-4">
            <label className="relative block">
              <span className="sr-only">{t('map.searchLabel')}</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('map.searchPh')}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm focus:border-brand-500 focus:bg-surface focus:ring-4 focus:ring-tint-strong focus:outline-none" />
            </label>
            {/* Legend = filter: tap a status to hide/show its pins */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('map.statusGroup')}>
              {STATUSES.filter(({ value }) => counts[value]).map(({ value }) => {
                const off = hidden.includes(value)
                return (
                  <button key={value} type="button" onClick={() => toggle(value)} aria-pressed={!off}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition ${
                      off ? 'bg-slate-50 text-slate-400 line-through ring-slate-200' : 'bg-surface text-slate-700 ring-slate-200 hover:ring-slate-300'}`}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: off ? '#cbd5e1' : STATUS_COLORS[value] }} aria-hidden />
                    {statusLabel(value)} <span className="text-slate-400">{num(counts[value])}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto" aria-label={t('map.listLabel')}>
            {visible.length === 0 && <li className="p-6 text-center text-sm text-slate-500">{t('map.none')}</li>}
            {visible.map((issue) => (
              <li key={issue.id}>
                <button type="button" onClick={() => focus(issue)}
                  onMouseEnter={() => setHovered(issue.id)} onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(issue.id)} onBlur={() => setHovered(null)}
                  className="flex w-full gap-3 p-3 text-left transition hover:bg-tint/60 focus:bg-tint/60 focus:outline-none">
                  <Thumb issue={issue} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block truncate text-sm font-bold text-slate-900">{auto(issue.title)}</span>
                    <span className="flex items-center gap-1 truncate text-xs text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0" aria-hidden /> {auto(issue.area) || t('card.locationPinned')}
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <StatusBadge status={issue.status} />
                      <span className="shrink-0 text-[11px] whitespace-nowrap text-slate-400">{ago(issue.created_at)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}

function Counter({ label, value, color }: { label: string; value: number; color: string }) {
  const { num } = useI18n()
  return (
    <div className="min-w-20 rounded-2xl bg-white/10 px-4 py-2 ring-1 ring-white/15 backdrop-blur">
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-brand-100/80">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden /> {label}
      </dt>
      <dd className="text-2xl font-extrabold text-white">{num(value)}</dd>
    </div>
  )
}

function Chip({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: LucideIcon; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition ${
        active ? 'bg-brand-900 text-white shadow-md shadow-brand-900/20' : 'bg-surface text-slate-600 ring-1 ring-slate-200 hover:text-slate-900 hover:ring-slate-300'}`}>
      <Icon className="h-4 w-4" aria-hidden /> {label}
    </button>
  )
}

function Thumb({ issue }: { issue: IssueSummary }) {
  const Icon = CATEGORY_ICONS[issue.category]
  return issue.thumbnail ? (
    <img src={issue.thumbnail} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
  ) : (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
      <Icon className="h-6 w-6" aria-hidden />
    </span>
  )
}

/** The card shown when a pin is clicked. Leaflet's own CSS styles <p> and <a>, so "!" makes our classes win. */
function PopupCard({ issue }: { issue: IssueSummary }) {
  const Icon = CATEGORY_ICONS[issue.category]
  const { t, category, auto } = useI18n()
  return (
    <div className="[&_p]:m-0!">
      {issue.thumbnail ? (
        <img src={issue.thumbnail} alt="" className="h-32 w-full object-cover" />
      ) : (
        <div className="flex h-20 items-center justify-center gap-2 bg-slate-100 text-xs text-slate-400">
          <ImageOff className="h-5 w-5" aria-hidden /> {t('map.noPhoto')}
        </div>
      )}
      <div className="flex flex-col items-start gap-2 p-4">
        <div className="flex w-full items-center justify-between gap-2">
          <StatusBadge status={issue.status} />
          <span className="font-mono text-[11px] text-slate-400">{issue.case_id}</span>
        </div>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-link"><Icon className="h-3.5 w-3.5" aria-hidden /> {category(issue.category)}</p>
        <p className="text-sm leading-snug font-bold text-slate-900">{auto(issue.title)}</p>
        <p className="text-xs text-slate-500">{auto(issue.area)}</p>
        <Link to={`/issues/${issue.case_id}`}
          className="mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white! hover:bg-brand-700">
          {t('map.openCase')} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  )
}
