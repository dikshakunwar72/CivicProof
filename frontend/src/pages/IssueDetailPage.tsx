import { ArrowLeft, Building2, CheckCircle2, ExternalLink, FileText, History, MapPin, User } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getIssue } from '../api/issues'
import { useAuth } from '../auth/AuthContext'
import { AuthorityPanel } from '../components/AuthorityPanel'
import { CaseProgress } from '../components/CaseProgress'
import { CreditedPhoto } from '../components/CreditedPhoto'
import { Contours, Ridge } from '../components/Decor'
import { ProofSection } from '../components/ProofSection'
import { StatusBadge } from '../components/StatusBadge'
import { ErrorBox, Loading } from '../components/States'
import { useApi, usePageTitle } from '../lib/hooks'
import { CATEGORY_ICONS } from '../lib/icons'
import { useI18n } from '../i18n'
import { STATUS_COLORS } from '../lib/labels'

// The map library is large: load it only when a case page is opened, in its own file
const IssueLocationMap = lazy(() =>
  import('../components/IssueLocationMap').then((m) => ({ default: m.IssueLocationMap })))

export function IssueDetailPage() {
  const { caseId = '' } = useParams() // from the URL /issues/:caseId
  const { user } = useAuth()
  const { t, category, role, date, ago, note, auto } = useI18n()
  // The key includes the user, so logging in/out re-fetches (available actions depend on who asks)
  const { data: issue, error, reload, mutate } = useApi(`${caseId}:${user?.id ?? 'anon'}`, () => getIssue(caseId))
  usePageTitle(issue ? `${issue.case_id}: ${auto(issue.title)}` : caseId)
  const isStaff = user?.role === 'authority' || user?.role === 'admin'
  // Facts passed by the report page, worded here: "Thank you! Your report is public as CP-00007."
  const passed = (useLocation().state as { notice?: { id: string; failed: number } } | null)?.notice
  const notice = passed && (passed.failed
    ? t('notice.photoFail', { id: passed.id, n: passed.failed })
    : t('notice.thanks', { id: passed.id }))

  if (error) return <ErrorBox message={error} onRetry={reload} />
  if (!issue) return <Loading text={t('case.loading')} />
  const CategoryIcon = CATEGORY_ICONS[issue.category]
  const cover = issue.images[0]?.image_url

  return (
    <div className="rise space-y-6">
      {notice && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> {notice}
        </p>
      )}

      {/* Case header: a dark band with the report photo faded in on the right */}
      <header className="relative isolate overflow-hidden rounded-3xl bg-brand-950 px-6 pt-6 pb-24 text-white shadow-lift sm:px-10 sm:pt-8 sm:pb-28">
        {cover && (
          <>
            <img src={cover} alt="" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-50 sm:w-3/5" />
            {/* Fade the photo into the band, so the text on the left stays readable */}
            <span className="absolute inset-0 -z-10 bg-linear-to-r from-brand-950 from-35% via-brand-950/85 to-brand-950/30" aria-hidden />
            <span className="absolute inset-0 -z-10 bg-linear-to-t from-brand-950 via-transparent to-transparent" aria-hidden />
          </>
        )}
        {!cover && <Contours />}

        <div className="relative max-w-3xl space-y-4">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-100/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t('case.allIssues')}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs font-semibold text-white ring-1 ring-white/15">{issue.case_id}</span>
            <StatusBadge status={issue.status} onImage />
            <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/15">
              <CategoryIcon className="h-3.5 w-3.5" aria-hidden /> {category(issue.category)}
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{auto(issue.title)}</h1>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-brand-100/85">
            <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden /> {auto(issue.area) || t('card.locationPinned')}</span>
            <span className="flex items-center gap-1.5"><User className="h-4 w-4" aria-hidden /> {t('case.reportedBy', { name: issue.reporter, when: ago(issue.created_at) })}</span>
          </p>
        </div>
        <Ridge className="absolute inset-x-0 bottom-0 h-14 w-full sm:h-16" />
      </header>

      {/* How far along the case is: overlaps the bottom of the band */}
      <div className="relative -mt-20 mx-3 card px-4 py-5 sm:-mt-24 sm:mx-6 sm:px-8">
        <CaseProgress status={issue.status} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        {/* Left: the report */}
        <div className="space-y-6 lg:col-span-2">
        <section className="space-y-4 card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><FileText className="h-5 w-5 text-link" aria-hidden /> {t('case.whatReported')}</h2>
          <p className="whitespace-pre-line text-slate-700">{auto(issue.description)}</p>

          {issue.images.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {issue.images.map((img) => (
                <CreditedPhoto key={img.id} url={img.image_url} alt={t('case.reportPhoto')} credit={img.credit} creditUrl={img.credit_url} />
              ))}
            </div>
          )}

          <dl className="grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden />
              <div>
                <dt className="text-slate-500">{t('case.location')}</dt>
                <dd>{auto(issue.area) || '-'}<br />
                  <span className="font-mono text-xs text-slate-500">{issue.latitude}, {issue.longitude}</span>
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <User className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden />
              <div>
                <dt className="text-slate-500">{t('case.reportedByLabel')}</dt>
                <dd>{issue.reporter}<br /><span className="text-xs text-slate-500">{date(issue.created_at)}</span></dd>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Building2 className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden />
              <div>
                <dt className="text-slate-500">{t('case.responsible')}</dt>
                <dd>{issue.department ? auto(issue.department) : t('case.notAssigned')}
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
              target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-link hover:underline">
              {t('case.openOsm')} <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </div>
        </section>

        {/* Before/after photos and citizen verification: everyone sees this */}
        <ProofSection issue={issue} onUpdated={mutate} />

        {/* Only authority staff see this; the backend enforces it anyway */}
        {isStaff && <AuthorityPanel issue={issue} onUpdated={mutate} />}
        </div>

        {/* Right: the public timeline */}
        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <History className="h-5 w-5 text-link" aria-hidden /> {t('case.timeline')}
          </h2>
          <p className="mb-5 text-xs text-slate-500">{t('case.timelineNote')}</p>
          <ol className="relative space-y-5 border-l-2 border-slate-100 pl-5">
            {issue.timeline.map((event, i) => {
              const latest = i === issue.timeline.length - 1
              return (
                <li key={event.id} className="relative">
                  {/* The dot has the colour of the status this step moved the case to */}
                  <span className={`absolute top-1 -left-[1.69rem] h-3.5 w-3.5 rounded-full ring-4 ${latest ? 'ring-tint-strong' : 'ring-surface'}`}
                    style={{ backgroundColor: STATUS_COLORS[event.new_status] }} aria-hidden />
                  <StatusBadge status={event.new_status} />
                  {event.note && <p className={`mt-1.5 text-sm ${latest ? 'font-medium text-slate-900' : 'text-slate-700'}`}>{note(event.note)}</p>}
                  <p className="mt-1 text-xs text-slate-500">
                    {event.updated_by} ({role(event.updated_by_role)}) · {date(event.created_at)}
                  </p>
                </li>
              )
            })}
          </ol>
        </section>
      </div>
    </div>
  )
}
