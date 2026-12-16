import { BadgeCheck, Camera, ImageOff, ListChecks, Map as MapIcon, MapPin, PlusCircle, Search } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { getStats } from '../api/authority'
import { listIssues } from '../api/issues'
import { StatusBadge } from '../components/StatusBadge'
import { Empty, ErrorBox, Loading } from '../components/States'
import { useApi, useDebounced, usePageTitle } from '../lib/hooks'
import { CATEGORIES, STATUSES, formatDate } from '../lib/labels'
import type { IssueFilters } from '../types'

export function IssueFeedPage() {
  usePageTitle()
  const [filters, setFilters] = useState<IssueFilters>({ category: '', status: '', search: '' })
  // Wait until typing pauses before searching, instead of one request per keystroke
  const query = useDebounced(filters, 250)
  // Re-fetches whenever the (debounced) filters change
  const { data: issues = [], loading, error, reload } = useApi(JSON.stringify(query), () => listIssues(query))

  const update = (key: keyof IssueFilters) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }))

  return (
    <div className="space-y-6">
      <Hero />

      <div>
        <h2 className="text-xl font-bold text-brand-900">Public issues</h2>
        <p className="text-sm text-slate-600">Every report, every update and every resolution claim is public.</p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <label className="relative sm:col-span-1">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" aria-hidden />
          <input
            type="search"
            placeholder="Search issues…"
            value={filters.search}
            onChange={update('search')}
            className="w-full rounded-md border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none"
          />
        </label>
        <select value={filters.category} onChange={update('category')} aria-label="Category"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select value={filters.status} onChange={update('status')} aria-label="Status"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      {/* Results: loading → error → empty → list */}
      {loading ? (
        <Loading text="Loading issues…" />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : issues.length === 0 ? (
        <Empty title="No issues found">Try different filters, or be the first to report one.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {issues.map((issue) => (
            <li key={issue.id}>
              <Link to={`/issues/${issue.case_id}`}
                className="flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:border-brand-500 hover:shadow-md">
                {issue.thumbnail ? (
                  // loading="lazy": the browser downloads photos only as they scroll into view
                  <img src={issue.thumbnail} alt="" loading="lazy" className="h-40 w-full object-cover" />
                ) : (
                  <div className="flex h-40 flex-col items-center justify-center gap-1 bg-slate-100 text-slate-400">
                    <ImageOff className="h-7 w-7" aria-hidden />
                    <span className="text-xs">No photo with this report</span>
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">{issue.case_id}</span>
                    <StatusBadge status={issue.status} label={issue.status_label} />
                  </div>
                  <h2 className="font-semibold text-slate-900">{issue.title}</h2>
                  <p className="text-xs text-slate-500">{issue.category_label}</p>
                  <div className="mt-auto flex items-center justify-between pt-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      {issue.area || 'Location pinned'}
                    </span>
                    <span>{formatDate(issue.created_at)}</span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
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
