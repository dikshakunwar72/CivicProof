import { BadgeCheck, Building2, Camera, CircleAlert, Hourglass, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useI18n } from '../i18n'
import type { IssueDetail, ResolutionEvidence, Verification } from '../types'
import { CompareSlider } from './CompareSlider'
import { CreditedPhoto } from './CreditedPhoto'
import { VerifyPanel } from './VerifyPanel'

interface Props {
  issue: IssueDetail
  onUpdated: (issue: IssueDetail) => void
}

/**
 * "Authority says it's fixed" vs "citizens confirm it's fixed", side by side.
 * Shows the latest round of evidence as before/after photos, every citizen's
 * answer, and (when the case is waiting) the panel to confirm or dispute.
 */
export function ProofSection({ issue, onUpdated }: Props) {
  const { t, date, note } = useI18n()
  if (issue.evidence.length === 0) return null
  const rounds = issue.evidence
  const latest = rounds[rounds.length - 1]
  const earlier = rounds.slice(0, -1).reverse()
  const before = issue.images[0]
  const confirmations = latest.verifications.filter((v) => v.verdict === 'confirmed').length

  return (
    <section className="space-y-5 card p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
        <Camera className="h-5 w-5 text-link" aria-hidden /> {t('proof.title')}
        {rounds.length > 1 && <span className="text-sm font-normal text-slate-500">{t('proof.attempt', { n: rounds.length })}</span>}
      </h2>

      <Scoreboard issue={issue} latest={latest} confirmations={confirmations} />
      <StatusBanner issue={issue} confirmations={confirmations} />

      {before && latest.image_url ? (
        <CompareSlider
          before={{ url: before.image_url, credit: before.credit, creditUrl: before.credit_url }}
          after={{ url: latest.image_url, credit: latest.credit, creditUrl: latest.credit_url }} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t('proof.before')}</p>
            {before
              ? <CreditedPhoto url={before.image_url} alt={t('proof.altBefore')} credit={before.credit} creditUrl={before.credit_url} />
              : <NoPhoto text={t('proof.noReportPhoto')} />}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t('proof.after')}</p>
            {latest.image_url
              ? <CreditedPhoto url={latest.image_url} alt={t('proof.altAfter')} credit={latest.credit} creditUrl={latest.credit_url} />
              : <NoPhoto text={t('proof.noPhoto')} />}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm ring-1 ring-slate-100">
        <p className="text-slate-800">{note(latest.note)}</p>
        <p className="mt-1 text-xs text-slate-500">{t('proof.submittedBy', { name: latest.submitted_by, date: date(latest.created_at) })}</p>
      </div>

      <Responses verifications={latest.verifications} />

      {issue.status === 'awaiting_verification' && <VerifyPanel issue={issue} onUpdated={onUpdated} />}

      {earlier.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600 hover:text-slate-900">
            {t('proof.earlier', { n: earlier.length })}
          </summary>
          <div className="mt-3 space-y-4">
            {earlier.map((round) => <EarlierRound key={round.id} round={round} />)}
          </div>
        </details>
      )}
    </section>
  )
}

/** The heart of CivicProof: the authority's claim and the citizens' answer, kept apart. */
function Scoreboard({ issue, latest, confirmations }: { issue: IssueDetail; latest: ResolutionEvidence; confirmations: number }) {
  const { t, date } = useI18n()
  const needed = issue.confirmations_needed
  const verdict = issue.status === 'verified'
    ? { text: t('proof.confirmed'), tone: 'text-emerald-700', icon: BadgeCheck }
    : issue.status === 'disputed' || issue.status === 'in_progress'
      ? { text: t('proof.disputed'), tone: 'text-red-700', icon: CircleAlert }
      : { text: t('proof.progress', { n: confirmations, needed }), tone: 'text-violet-700', icon: Hourglass }
  return (
    <div className="grid overflow-hidden rounded-2xl ring-1 ring-slate-200 sm:grid-cols-2">
      <div className="flex items-start gap-3 bg-slate-50 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-slate-600 ring-1 ring-slate-200">
          <Building2 className="h-5 w-5" aria-hidden />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t('proof.authoritySays')}</p>
          <p className="mt-1 font-bold text-slate-900">{t('proof.itsFixed')}</p>
          <p className="mt-0.5 text-xs text-slate-500">{latest.submitted_by} · {date(latest.created_at)}</p>
        </div>
      </div>
      <div className="flex items-start gap-3 border-t border-slate-200 bg-surface p-4 sm:border-t-0 sm:border-l">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-50 ring-1 ring-slate-200 ${verdict.tone}`}>
          <verdict.icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t('proof.citizensSay')}</p>
          <p className={`mt-1 font-bold ${verdict.tone}`}>{verdict.text}</p>
          {/* One dot per confirmation needed: filled when a citizen confirmed */}
          {issue.status === 'awaiting_verification' && (
            <p className="mt-1.5 flex gap-1" aria-hidden>
              {Array.from({ length: needed }, (_, i) => (
                <span key={i} className={`h-2 w-6 rounded-full ${i < confirmations ? 'bg-emerald-500' : 'bg-slate-200'}`} />
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function StatusBanner({ issue, confirmations }: { issue: IssueDetail; confirmations: number }) {
  const { t } = useI18n()
  if (issue.status === 'verified') {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
        <BadgeCheck className="h-5 w-5 shrink-0" aria-hidden /> {t('proof.bannerVerified')}
      </p>
    )
  }
  if (issue.status === 'disputed' || issue.status === 'in_progress') {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <CircleAlert className="h-5 w-5 shrink-0" aria-hidden />
        {issue.status === 'disputed'
          ? t('proof.bannerDisputed')
          : t('proof.bannerRework')}
      </p>
    )
  }
  return (
    <p className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800">
      {t('proof.bannerWaiting1')}<strong>{t('proof.bannerWaitingStrong')}</strong>
      {t('proof.bannerWaiting2', { n: confirmations, needed: issue.confirmations_needed })}
    </p>
  )
}

function Responses({ verifications }: { verifications: Verification[] }) {
  const { t, date, auto } = useI18n()
  if (verifications.length === 0) return <p className="text-sm text-slate-500">{t('proof.noResponses')}</p>
  return (
    <ul className="space-y-3">
      {verifications.map((v) => {
        const confirmed = v.verdict === 'confirmed'
        const Icon = confirmed ? ThumbsUp : ThumbsDown
        return (
          <li key={v.id} className={`flex gap-3 rounded-xl p-3 ring-1 ${confirmed ? 'bg-emerald-50/50 ring-emerald-100' : 'bg-red-50/50 ring-red-100'}`}>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${confirmed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 space-y-2 text-sm">
              <p>
                <span className="font-medium text-slate-900">{v.citizen}</span>
                {v.is_reporter && <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{t('proof.reporterTag')}</span>}
                <span className={`ml-2 font-semibold ${confirmed ? 'text-emerald-700' : 'text-red-700'}`}>{t(confirmed ? 'verdict.confirmed' : 'verdict.disputed')}</span>
                <span className="ml-2 text-xs text-slate-500">{date(v.created_at)}</span>
              </p>
              {v.comment && <p className="text-slate-700">{auto(v.comment)}</p>}
              {v.image_url && (
                <div className="max-w-xs">
                  <CreditedPhoto url={v.image_url} alt={t('proof.photoFrom', { name: v.citizen })} credit={v.credit} creditUrl={v.credit_url} className="h-32" />
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function EarlierRound({ round }: { round: ResolutionEvidence }) {
  const { t, date, note } = useI18n()
  return (
    <div className="space-y-3 border-l-2 border-red-200 pl-4">
      <div className="flex gap-3">
        {round.image_url && <img src={round.image_url} alt={t('proof.altEarlier')} className="h-20 w-28 shrink-0 rounded object-cover" />}
        <div>
          <p className="text-slate-800">{note(round.note)}</p>
          <p className="text-xs text-slate-500">{round.submitted_by} · {date(round.created_at)}</p>
        </div>
      </div>
      <Responses verifications={round.verifications} />
    </div>
  )
}

function NoPhoto({ text }: { text: string }) {
  return <div className="flex h-48 items-center justify-center rounded-md bg-slate-100 text-sm text-slate-500">{text}</div>
}
