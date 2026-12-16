import { AlertTriangle, CheckCircle2, HardHat, Hourglass, Inbox, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { getStats } from '../api/authority'
import { listIssues } from '../api/issues'
import { StatusBadge } from '../components/StatusBadge'
import { Empty, ErrorBox, Loading } from '../components/States'
import { useApi, usePageTitle } from '../lib/hooks'
import { formatDate } from '../lib/labels'
import type { Status } from '../types'

// Work queues: each tab is a group of statuses
const QUEUES: { id: string; label: string; statuses: Status[]; hint: string; icon: LucideIcon; tint: string }[] = [
  { id: 'new', label: 'Needs review', statuses: ['submitted', 'under_review'], hint: 'New reports to check and assign', icon: Inbox, tint: 'bg-sky-100 text-sky-700' },
  { id: 'active', label: 'Active work', statuses: ['assigned', 'in_progress'], hint: 'Assigned or being fixed', icon: HardHat, tint: 'bg-amber-100 text-amber-800' },
  { id: 'disputed', label: 'Disputed', statuses: ['disputed'], hint: 'Citizens say it is NOT fixed: follow up', icon: AlertTriangle, tint: 'bg-red-100 text-red-700' },
  { id: 'waiting', label: 'Awaiting citizens', statuses: ['awaiting_verification'], hint: 'Fix claimed, waiting for verification', icon: Hourglass, tint: 'bg-violet-100 text-violet-700' },
  { id: 'closed', label: 'Closed', statuses: ['verified', 'rejected'], hint: 'Verified resolved or rejected', icon: CheckCircle2, tint: 'bg-emerald-100 text-emerald-700' },
]

export function DashboardPage() {
  usePageTitle('Authority dashboard')
  const [queueId, setQueueId] = useState('new')
  const [onlyMine, setOnlyMine] = useState(false)
  const queue = QUEUES.find((q) => q.id === queueId)!
  const mine = onlyMine ? ('me' as const) : ('' as const)

  const stats = useApi(`stats:${mine}`, () => getStats({ assigned_to: mine }))
  const filters = { status: queue.statuses.join(','), assigned_to: mine }
  const issues = useApi(JSON.stringify(filters), () => listIssues(filters))

  const count = (statuses: Status[]) =>
    stats.data ? statuses.reduce((sum, s) => sum + stats.data!.by_status[s], 0) : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl">Authority dashboard</h1>
          <p className="text-sm text-slate-600">Review reports, assign responsibility and keep the public updated.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-brand-600" />
          Only issues assigned to me
        </label>
      </div>

      {/* Queue tiles double as tabs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" role="tablist">
        {QUEUES.map((q) => {
          const active = q.id === queueId
          return (
            <button key={q.id} role="tab" aria-selected={active} onClick={() => setQueueId(q.id)}
              className={`flex flex-col gap-3 rounded-2xl bg-white p-4 text-left shadow-soft ring-1 transition ${
                active ? 'ring-2 ring-brand-500' : 'ring-slate-200 hover:-translate-y-0.5 hover:ring-slate-300'}`}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${q.tint}`}>
                <q.icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block text-3xl font-extrabold text-slate-900">{count(q.statuses) ?? '–'}</span>
                <span className="block text-sm font-semibold text-slate-600">{q.label}</span>
              </span>
            </button>
          )
        })}
      </div>

      <section className="card">
        <p className="border-b border-slate-100 px-4 py-3 text-sm text-slate-600">{queue.hint}</p>
        {issues.loading ? (
          <Loading />
        ) : issues.error ? (
          <div className="p-4"><ErrorBox message={issues.error} onRetry={issues.reload} /></div>
        ) : issues.data!.length === 0 ? (
          <div className="p-4"><Empty title="Nothing in this queue">Nice work! 🎉</Empty></div>
        ) : (
          <>
          {/* Phones: one card per case (a 6-column table doesn't fit on a small screen) */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {issues.data!.map((issue) => (
              <li key={issue.id}>
                <Link to={`/issues/${issue.case_id}`} className="block space-y-1 px-4 py-3 hover:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-brand-600">{issue.case_id}</span>
                    <StatusBadge status={issue.status} label={issue.status_label} />
                  </div>
                  <p className="font-medium text-slate-900">{issue.title}</p>
                  <p className="text-xs text-slate-500">
                    {issue.area || '-'} · {issue.department ?? 'Unassigned'} · {formatDate(issue.updated_at)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablets and desktops: the full table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2 font-medium">Case</th>
                  <th className="px-4 py-2 font-medium">Issue</th>
                  <th className="px-4 py-2 font-medium">Area</th>
                  <th className="px-4 py-2 font-medium">Department</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Last update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.data!.map((issue) => (
                  <tr key={issue.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link to={`/issues/${issue.case_id}`} className="text-brand-600 hover:underline">{issue.case_id}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/issues/${issue.case_id}`} className="font-medium text-slate-900 hover:underline">{issue.title}</Link>
                      <p className="text-xs text-slate-500">{issue.category_label}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{issue.area || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{issue.department ?? <span className="text-slate-400">Unassigned</span>}</td>
                    <td className="px-4 py-3"><StatusBadge status={issue.status} label={issue.status_label} /></td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500">{formatDate(issue.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  )
}
