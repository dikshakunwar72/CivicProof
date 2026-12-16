import { BadgeCheck, Building2, Camera, CircleAlert, Hourglass, ThumbsDown, ThumbsUp } from 'lucide-react'
import { formatDate } from '../lib/labels'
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
  if (issue.evidence.length === 0) return null
  const rounds = issue.evidence
  const latest = rounds[rounds.length - 1]
  const earlier = rounds.slice(0, -1).reverse()
  const before = issue.images[0]
  const confirmations = latest.verifications.filter((v) => v.verdict === 'confirmed').length

  return (
    <section className="space-y-5 card p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
        <Camera className="h-5 w-5 text-brand-600" aria-hidden /> Proof of resolution
        {rounds.length > 1 && <span className="text-sm font-normal text-slate-500">(attempt {rounds.length})</span>}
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
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Before: reported by citizen</p>
            {before
              ? <CreditedPhoto url={before.image_url} alt="Before: the reported problem" credit={before.credit} creditUrl={before.credit_url} />
              : <NoPhoto text="The report had no photo" />}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">After: authority's evidence</p>
            {latest.image_url
              ? <CreditedPhoto url={latest.image_url} alt="After: completion evidence" credit={latest.credit} creditUrl={latest.credit_url} />
              : <NoPhoto text="No photo" />}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm ring-1 ring-slate-100">
        <p className="text-slate-800">{latest.note}</p>
        <p className="mt-1 text-xs text-slate-500">Submitted by {latest.submitted_by} · {formatDate(latest.created_at)}</p>
      </div>

      <Responses verifications={latest.verifications} />

      {issue.status === 'awaiting_verification' && <VerifyPanel issue={issue} onUpdated={onUpdated} />}

      {earlier.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600 hover:text-slate-900">
            Earlier evidence that citizens disputed ({earlier.length})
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
  const needed = issue.confirmations_needed
  const verdict = issue.status === 'verified'
    ? { text: 'Fix confirmed', tone: 'text-emerald-700', icon: BadgeCheck }
    : issue.status === 'disputed' || issue.status === 'in_progress'
      ? { text: 'Fix disputed', tone: 'text-red-700', icon: CircleAlert }
      : { text: `${confirmations} of ${needed} confirmations`, tone: 'text-violet-700', icon: Hourglass }
  return (
    <div className="grid overflow-hidden rounded-2xl ring-1 ring-slate-200 sm:grid-cols-2">
      <div className="flex items-start gap-3 bg-slate-50 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200">
          <Building2 className="h-5 w-5" aria-hidden />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Authority says</p>
          <p className="mt-1 font-bold text-slate-900">It's fixed</p>
          <p className="mt-0.5 text-xs text-slate-500">{latest.submitted_by} · {formatDate(latest.created_at)}</p>
        </div>
      </div>
      <div className="flex items-start gap-3 border-t border-slate-200 bg-white p-4 sm:border-t-0 sm:border-l">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-50 ring-1 ring-slate-200 ${verdict.tone}`}>
          <verdict.icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Citizens say</p>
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
  if (issue.status === 'verified') {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
        <BadgeCheck className="h-5 w-5 shrink-0" aria-hidden /> Citizens confirmed this fix. The case is closed.
      </p>
    )
  }
  if (issue.status === 'disputed' || issue.status === 'in_progress') {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <CircleAlert className="h-5 w-5 shrink-0" aria-hidden />
        {issue.status === 'disputed'
          ? 'Citizens say this is NOT fixed. The authority must return to the site.'
          : 'The last fix was disputed. The authority is working on it again.'}
      </p>
    )
  }
  return (
    <p className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-800">
      The authority says this is fixed. <strong>It is not closed until citizens confirm.</strong>{' '}
      {confirmations} of {issue.confirmations_needed} confirmations so far (the reporter's confirmation alone is enough).
    </p>
  )
}

function Responses({ verifications }: { verifications: Verification[] }) {
  if (verifications.length === 0) return <p className="text-sm text-slate-500">No citizen has responded yet.</p>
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
                {v.is_reporter && <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">reporter</span>}
                <span className={`ml-2 font-semibold ${confirmed ? 'text-emerald-700' : 'text-red-700'}`}>{v.verdict_label}</span>
                <span className="ml-2 text-xs text-slate-500">{formatDate(v.created_at)}</span>
              </p>
              {v.comment && <p className="text-slate-700">{v.comment}</p>}
              {v.image_url && (
                <div className="max-w-xs">
                  <CreditedPhoto url={v.image_url} alt={`Photo from ${v.citizen}`} credit={v.credit} creditUrl={v.credit_url} className="h-32" />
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
  return (
    <div className="space-y-3 border-l-2 border-red-200 pl-4">
      <div className="flex gap-3">
        {round.image_url && <img src={round.image_url} alt="Earlier evidence" className="h-20 w-28 shrink-0 rounded object-cover" />}
        <div>
          <p className="text-slate-800">{round.note}</p>
          <p className="text-xs text-slate-500">{round.submitted_by} · {formatDate(round.created_at)}</p>
        </div>
      </div>
      <Responses verifications={round.verifications} />
    </div>
  )
}

function NoPhoto({ text }: { text: string }) {
  return <div className="flex h-48 items-center justify-center rounded-md bg-slate-100 text-sm text-slate-500">{text}</div>
}
