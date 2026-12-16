import { AlertTriangle, Briefcase, CheckCircle2, HardHat, Hourglass, Inbox, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { getStats } from '../api/authority'
import { listIssues } from '../api/issues'
import { PageHeader } from '../components/PageHeader'
import { StatusBadge } from '../components/StatusBadge'
import { Empty, ErrorBox, Loading } from '../components/States'
import { useAuth } from '../auth/AuthContext'
import { useApi, usePageTitle } from '../lib/hooks'
import { useI18n } from '../i18n'
import type { Status } from '../types'

// Work queues: each tab is a group of statuses
const QUEUES: { id: 'new' | 'active' | 'disputed' | 'waiting' | 'closed'; statuses: Status[]; icon: LucideIcon; tint: string }[] = [
  { id: 'new', statuses: ['submitted', 'under_review'], icon: Inbox, tint: 'bg-sky-100 text-sky-700' },
  { id: 'active', statuses: ['assigned', 'in_progress'], icon: HardHat, tint: 'bg-amber-100 text-amber-800' },
  { id: 'disputed', statuses: ['disputed'], icon: AlertTriangle, tint: 'bg-red-100 text-red-700' },
  { id: 'waiting', statuses: ['awaiting_verification'], icon: Hourglass, tint: 'bg-violet-100 text-violet-700' },
  { id: 'closed', statuses: ['verified', 'rejected'], icon: CheckCircle2, tint: 'bg-emerald-100 text-emerald-700' },
]

export function DashboardPage() {
  const { t, num, category, date, auto } = useI18n()
  usePageTitle(t('dash.pageTitle'))
  const { user } = useAuth()
  const [queueId, setQueueId] = useState<(typeof QUEUES)[number]['id']>('new')
  const [onlyMine, setOnlyMine] = useState(false)
  const queue = QUEUES.find((q) => q.id === queueId)!
  const mine = onlyMine ? ('me' as const) : ('' as const)

  const stats = useApi(`stats:${mine}`, () => getStats({ assigned_to: mine }))
  const filters = { status: queue.statuses.join(','), assigned_to: mine }
  const issues = useApi(JSON.stringify(filters), () => listIssues(filters))

  const count = (statuses: Status[]) =>
    stats.data ? statuses.reduce((sum, s) => sum + stats.data!.by_status[s], 0) : null

  return (
    <div className="rise space-y-6">
      <PageHeader overlap eyebrow={t('dash.eyebrow')} icon={Briefcase}
        title={t('dash.hello', { name: user?.first_name || user?.username || t('dash.officer') })}
        subtitle={t('dash.subtitle')}
        aside={
          // A switch: a styled checkbox (role="switch" tells screen readers it is on/off)
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold ring-1 ring-white/15 backdrop-blur">
            <input type="checkbox" role="switch" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} className="peer sr-only" />
            <span className="relative h-6 w-11 rounded-full bg-white/20 transition peer-checked:bg-amber-400 peer-focus-visible:ring-2 peer-focus-visible:ring-surface after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-surface after:shadow after:transition peer-checked:after:translate-x-5" aria-hidden />
            {t('dash.onlyMine')}
          </label>
        } />

      {/* Queue tiles double as tabs */}
      <div className="relative -mt-16 grid grid-cols-2 gap-3 px-3 sm:-mt-20 sm:grid-cols-3 sm:px-6 lg:grid-cols-5" role="tablist">
        {QUEUES.map((q) => {
          const active = q.id === queueId
          return (
            <button key={q.id} role="tab" aria-selected={active} onClick={() => setQueueId(q.id)}
              className={`flex flex-col gap-3 rounded-2xl bg-surface p-4 text-left ring-1 transition ${
                active ? 'shadow-lift ring-2 ring-brand-500' : 'shadow-soft ring-slate-200 hover:-translate-y-0.5 hover:ring-slate-300'}`}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${q.tint}`}>
                <q.icon className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="block text-3xl font-extrabold text-slate-900">{count(q.statuses) === null ? '–' : num(count(q.statuses)!)}</span>
                <span className="block text-sm font-semibold text-slate-600">{t(`q.${q.id}`)}</span>
              </span>
            </button>
          )
        })}
      </div>

      <section className="card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${queue.tint}`}><queue.icon className="h-4 w-4" aria-hidden /></span>
          <div>
            <h2 className="font-bold text-slate-900">{t(`q.${queue.id}`)}</h2>
            <p className="text-xs text-slate-500">{t(`q.${queue.id}Hint`)}</p>
          </div>
        </div>
        {issues.loading ? (
          <Loading />
        ) : issues.error ? (
          <div className="p-4"><ErrorBox message={issues.error} onRetry={issues.reload} /></div>
        ) : issues.data!.length === 0 ? (
          <div className="p-4"><Empty title={t('dash.empty')}>{t('dash.emptyText')}</Empty></div>
        ) : (
          <>
          {/* Phones: one card per case (a 6-column table doesn't fit on a small screen) */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {issues.data!.map((issue) => (
              <li key={issue.id}>
                <Link to={`/issues/${issue.case_id}`} className="block space-y-1 px-4 py-3 hover:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-link">{issue.case_id}</span>
                    <StatusBadge status={issue.status} />
                  </div>
                  <p className="font-medium text-slate-900">{auto(issue.title)}</p>
                  <p className="text-xs text-slate-500">
                    {auto(issue.area) || '-'} · {issue.department ? auto(issue.department) : t('dash.unassigned')} · {date(issue.updated_at)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablets and desktops: the full table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{t('col.case')}</th>
                  <th className="px-4 py-2.5 font-semibold">{t('col.issue')}</th>
                  <th className="px-4 py-2.5 font-semibold">{t('col.area')}</th>
                  <th className="px-4 py-2.5 font-semibold">{t('col.department')}</th>
                  <th className="px-4 py-2.5 font-semibold">{t('col.status')}</th>
                  <th className="px-4 py-2.5 font-semibold">{t('col.updated')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.data!.map((issue) => (
                  <tr key={issue.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link to={`/issues/${issue.case_id}`} className="text-link hover:underline">{issue.case_id}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/issues/${issue.case_id}`} className="font-medium text-slate-900 hover:underline">{auto(issue.title)}</Link>
                      <p className="text-xs text-slate-500">{category(issue.category)}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{auto(issue.area) || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{issue.department ? auto(issue.department) : <span className="text-slate-400">{t('dash.unassigned')}</span>}</td>
                    <td className="px-4 py-3"><StatusBadge status={issue.status} /></td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500">{date(issue.updated_at)}</td>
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
