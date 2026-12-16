import {
  BadgeCheck, Camera, LayoutGrid, ListChecks, Map as MapIcon, MapPin, PlusCircle, Search, type LucideIcon,
} from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { getStats } from '../api/authority'
import { listIssues } from '../api/issues'
import { Contours } from '../components/Decor'
import { inputClass } from '../components/Form'
import { StatusBadge } from '../components/StatusBadge'
import { Empty, ErrorBox, Loading } from '../components/States'
import { useApi, useDebounced, usePageTitle } from '../lib/hooks'
import { CATEGORY_ICONS } from '../lib/icons'
import { CATEGORIES, STATUSES, formatDate, timeAgo } from '../lib/labels'
import type { Category, IssueFilters, IssueSummary } from '../types'

export function IssueFeedPage() {
  usePageTitle()
  const [filters, setFilters] = useState<IssueFilters>({ category: '', status: '', search: '' })
  // Wait until typing pauses before searching, instead of one request per keystroke
  const query = useDebounced(filters, 250)
  // Re-fetches whenever the (debounced) filters change
  const { data: issues = [], loading, error, reload } = useApi(JSON.stringify(query), () => listIssues(query))

  const update = (key: keyof IssueFilters) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }))
  const setCategory = (category: Category | '') => setFilters((f) => ({ ...f, category }))
  const filtered = Boolean(filters.category || filters.status || filters.search)

  return (
    <div className="space-y-8">
      <Hero />

      <section className="space-y-4" aria-labelledby="issues-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">The public record</p>
            <h2 id="issues-heading" className="text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl">Public issues</h2>
            <p className="text-sm text-slate-600">Every report, every update and every resolution claim is public.</p>
          </div>
          {!loading && !error && (
            <p className="text-sm text-slate-500">
              <span className="font-semibold text-slate-800">{issues.length}</span> {issues.length === 1 ? 'issue' : 'issues'}
              {filtered && (
                <button type="button" onClick={() => setFilters({ category: '', status: '', search: '' })}
                  className="ml-2 font-semibold text-brand-600 hover:underline">Clear filters</button>
              )}
            </p>
          )}
        </div>

        {/* Search + status */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input type="search" placeholder="Search potholes, streetlights, places…" value={filters.search}
              onChange={update('search')} className={`${inputClass} pl-10`} />
          </label>
          <select value={filters.status} onChange={update('status')} aria-label="Status" className={`${inputClass} sm:w-56`}>
            <option value="">All statuses</option>
            {STATUSES.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
          </select>
        </div>

        {/* Category chips: one tap instead of opening a dropdown. Scrolls sideways on phones. */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Category">
          <Chip active={!filters.category} onClick={() => setCategory('')} icon={LayoutGrid} label="All" />
          {CATEGORIES.map((c) => (
            <Chip key={c.value} active={filters.category === c.value} onClick={() => setCategory(c.value)}
              icon={CATEGORY_ICONS[c.value]} label={c.label} />
          ))}
        </div>

        {/* Results: loading → error → empty → list */}
        {loading ? (
          <Loading text="Loading issues…" />
        ) : error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : issues.length === 0 ? (
          <Empty title="No issues found">Try different filters, or be the first to report one.</Empty>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {/* Cards rise in one after another (capped, so long lists don't wait) */}
            {issues.map((issue, i) => (
              <li key={issue.id} className="rise" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}><IssueCard issue={issue} /></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Chip({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: LucideIcon; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition ${
        active
          ? 'bg-brand-900 text-white shadow-md shadow-brand-900/20'
          : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900 hover:ring-slate-300'}`}>
      <Icon className="h-4 w-4" aria-hidden /> {label}
    </button>
  )
}

function IssueCard({ issue }: { issue: IssueSummary }) {
  const Icon = CATEGORY_ICONS[issue.category]
  return (
    <Link to={`/issues/${issue.case_id}`}
      className="group card flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative h-44 overflow-hidden bg-slate-100">
        {issue.thumbnail ? (
          // loading="lazy": the browser downloads photos only as they scroll into view
          <img src={issue.thumbnail} alt="" loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          // No photo: the category icon on a small piece of contour map, so the card still looks intentional
          <div className="relative flex h-full flex-col items-center justify-center gap-2 bg-linear-to-br from-brand-50 to-brand-100/70 text-brand-700">
            <Contours className="text-brand-300/50" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-soft ring-1 ring-brand-100 transition duration-500 group-hover:scale-110">
              <Icon className="h-7 w-7" aria-hidden />
            </span>
            <span className="relative text-xs font-semibold text-brand-700/70">No photo with this report</span>
          </div>
        )}
        <div className="absolute top-3 left-3"><StatusBadge status={issue.status} label={issue.status_label} onImage /></div>
        <span className="absolute top-3 right-3 rounded-md bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white backdrop-blur">
          {issue.case_id}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-600">
          <Icon className="h-3.5 w-3.5" aria-hidden /> {issue.category_label}
        </p>
        <h3 className="leading-snug font-bold text-slate-900 group-hover:text-brand-700">{issue.title}</h3>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{issue.area || 'Location pinned'}</span>
          </span>
          <time dateTime={issue.created_at} title={formatDate(issue.created_at)} className="shrink-0">{timeAgo(issue.created_at)}</time>
        </div>
      </div>
    </Link>
  )
}

const STEPS = [
  { icon: Camera, title: 'Report', text: 'Photograph the problem and pin it on the map. It gets a public case number.' },
  { icon: ListChecks, title: 'Track', text: 'Every official action is added to a public timeline that nobody can edit.' },
  { icon: BadgeCheck, title: 'Verify', text: 'Officials post proof of the fix. It only counts when citizens confirm it.' },
]

/** The first thing a visitor sees: what CivicProof is, in one screen. */
function Hero() {
  const stats = useApi('home-stats', () => getStats())
  const total = stats.data?.total
  const verified = stats.data?.by_status.verified

  return (
    <section className="overflow-hidden rounded-xl bg-brand-900 text-white">
      <div className="space-y-6 p-6 sm:p-8">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Report it. Track it. Verify it.</h1>
          <p className="max-w-2xl text-brand-100">
            A public record of civic problems across Nepal: potholes, broken streetlights, blocked drains.
            Officials can say a problem is fixed, but <strong className="text-white">only citizens can confirm it</strong>.
          </p>
          {total !== undefined && (
            <p className="text-sm text-brand-100">
              <span className="font-semibold text-white">{total}</span> issues reported ·{' '}
              <span className="font-semibold text-white">{verified}</span> fixes verified by citizens
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/report" className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-50">
            <PlusCircle className="h-4 w-4" aria-hidden /> Report an issue
          </Link>
          <Link to="/map" className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/40 hover:bg-white/10">
            <MapIcon className="h-4 w-4" aria-hidden /> See the map
          </Link>
        </div>

        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="rounded-lg bg-white/10 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <Icon className="h-5 w-5 text-brand-100" aria-hidden /> {i + 1}. {title}
              </p>
              <p className="mt-1 text-sm text-brand-100">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
