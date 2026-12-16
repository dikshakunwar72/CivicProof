import { ArrowLeft, Building2, CheckCircle2, ExternalLink, MapPin, User } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getIssue } from '../api/issues'
import { useAuth } from '../auth/AuthContext'
import { AuthorityPanel } from '../components/AuthorityPanel'
import { CreditedPhoto } from '../components/CreditedPhoto'
import { ProofSection } from '../components/ProofSection'
import { StatusBadge } from '../components/StatusBadge'
import { ErrorBox, Loading } from '../components/States'
import { useApi, usePageTitle } from '../lib/hooks'
import { formatDate } from '../lib/labels'

// The map library is large: load it only when a case page is opened, in its own file
const IssueLocationMap = lazy(() =>
  import('../components/IssueLocationMap').then((m) => ({ default: m.IssueLocationMap })))

export function IssueDetailPage() {
  const { caseId = '' } = useParams() // from the URL /issues/:caseId
  const { user } = useAuth()
  // The key includes the user, so logging in/out re-fetches (available actions depend on who asks)
  const { data: issue, error, reload, mutate } = useApi(`${caseId}:${user?.id ?? 'anon'}`, () => getIssue(caseId))
  usePageTitle(issue ? `${issue.case_id}: ${issue.title}` : caseId)
  const isStaff = user?.role === 'authority' || user?.role === 'admin'
  // A message passed by the previous page, e.g. "Thank you! Your report is public as CP-00007."
  const notice = (useLocation().state as { notice?: string } | null)?.notice

  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!issue) return <Loading text="Loading case…" />

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All issues
      </Link>

      {notice && (
        <p className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> {notice}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: the report */}
        <div className="space-y-6 lg:col-span-2">
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm text-slate-500">{issue.case_id}</span>
            <StatusBadge status={issue.status} label={issue.status_label} />
            <span className="text-sm text-slate-500">{issue.category_label}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{issue.title}</h1>
          <p className="whitespace-pre-line text-slate-700">{issue.description}</p>

          {issue.images.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {issue.images.map((img) => (
                <CreditedPhoto key={img.id} url={img.image_url} alt="Report photo" credit={img.credit} creditUrl={img.credit_url} />
              ))}
            </div>
          )}

          <dl className="grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden />
              <div>
                <dt className="text-slate-500">Location</dt>
                <dd>{issue.area || '-'}<br />
                  <span className="font-mono text-xs text-slate-500">{issue.latitude}, {issue.longitude}</span>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <User className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden />
              <div>
                <dt className="text-slate-500">Reported by</dt>
                <dd>{issue.reporter}<br /><span className="text-xs text-slate-500">{formatDate(issue.created_at)}</span></dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Building2 className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden />
              <div>
                <dt className="text-slate-500">Responsible</dt>
                <dd>{issue.department ?? 'Not assigned yet'}
                  {issue.assigned_to && <><br /><span className="text-xs text-slate-500">{issue.assigned_to}</span></>}
                </dd>
              </div>
            </div>
          </dl>

          <div className="space-y-1">
            <Suspense fallback={<div className="h-56 animate-pulse rounded-md bg-slate-100" />}>
              <IssueLocationMap key={issue.case_id} latitude={issue.latitude} longitude={issue.longitude} status={issue.status} />
            </Suspense>
            <a href={`https://www.openstreetmap.org/?mlat=${issue.latitude}&mlon=${issue.longitude}#map=18/${issue.latitude}/${issue.longitude}`}
              target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline">
              Open in OpenStreetMap <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </div>
        </section>

        {/* Before/after photos and citizen verification: everyone sees this */}
        <ProofSection issue={issue} onUpdated={mutate} />

        {/* Only authority staff see this; the backend enforces it anyway */}
        {isStaff && <AuthorityPanel issue={issue} onUpdated={mutate} />}
        </div>

        {/* Right: the public timeline */}
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Case timeline</h2>
          <ol className="relative space-y-5 border-l border-slate-200 pl-5">
            {issue.timeline.map((event) => (
              <li key={event.id} className="relative">
                <span className="absolute top-1.5 -left-6.25 h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-white" aria-hidden />
                <StatusBadge status={event.new_status} label={event.new_status_label} />
                {event.note && <p className="mt-1 text-sm text-slate-700">{event.note}</p>}
                <p className="mt-1 text-xs text-slate-500">
                  {event.updated_by} ({event.updated_by_role}) · {formatDate(event.created_at)}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
