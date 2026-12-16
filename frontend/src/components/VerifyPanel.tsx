import { Info, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '../api/client'
import { verifyIssue } from '../api/issues'
import { useAuth } from '../auth/AuthContext'
import { useI18n } from '../i18n'
import type { IssueDetail, Verdict } from '../types'
import { FormError, inputClass, primaryButton } from './Form'
import { PhotoPicker, type Photo } from './PhotoPicker'

interface Props {
  issue: IssueDetail
  onUpdated: (issue: IssueDetail) => void
}

/**
 * The heart of CivicProof: citizens, not officials, decide whether a fix is real.
 * The backend tells us (verify_blocked_reason) whether this user may answer.
 */
export function VerifyPanel({ issue, onUpdated }: Props) {
  const { user } = useAuth()
  const { t, reason: reasonText } = useI18n()
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [comment, setComment] = useState('')
  const [photos, setPhotos] = useState<Photo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const reason = issue.verify_blocked_reason
  if (reason) {
    return (
      <p className="flex items-start gap-2 rounded-md bg-slate-50 px-4 py-3 text-sm text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <span>
          {reasonText(reason)}{' '}
          {!user && (
            <Link to="/login" state={{ from: `/issues/${issue.case_id}` }} className="font-medium text-link hover:underline">
              {t('verify.login')}
            </Link>
          )}
        </span>
      </p>
    )
  }

  const disputing = verdict === 'disputed'

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!verdict) return
    setSaving(true)
    setError(null)
    try {
      const updated = await verifyIssue(issue.case_id, verdict, comment, photos[0]?.file)
      photos.forEach((p) => URL.revokeObjectURL(p.preview))
      onUpdated(updated)
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  const choice = (value: Verdict, label: string, Icon: typeof ThumbsUp, colours: string) => (
    <button type="button" onClick={() => setVerdict(value)} aria-pressed={verdict === value}
      className={`flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-semibold ring-1 ${colours}`}>
      <Icon className="h-4 w-4" aria-hidden /> {label}
    </button>
  )

  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border border-violet-200 bg-violet-50/50 p-4">
      <p className="text-sm font-medium text-slate-800">{t('verify.question')}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {choice('confirmed', t('verify.yes'), ThumbsUp, verdict === 'confirmed'
          ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-surface text-emerald-700 ring-emerald-300 hover:bg-emerald-50')}
        {choice('disputed', t('verify.no'), ThumbsDown, disputing
          ? 'bg-red-600 text-white ring-red-600' : 'bg-surface text-red-700 ring-red-300 hover:bg-red-50')}
      </div>

      {verdict && (
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="verify-comment" className="block text-xs text-slate-600">
              {disputing ? <>{t('verify.whatWrong')} <span className="text-red-600">{t('verify.required')}</span></> : t('verify.commentOptional')}
            </label>
            <textarea id="verify-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)}
              required={disputing} className={inputClass}
              placeholder={disputing ? t('verify.phDispute') : t('verify.phConfirm')} />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-600">
              {t('verify.freshPhoto')} {disputing ? t('verify.photoRecommended') : t('verify.optional')}
            </p>
            <PhotoPicker photos={photos} onChange={setPhotos} max={1} hint={t('verify.photoHint')} />
          </div>
          <FormError message={error} />
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {disputing ? t('verify.submitDispute') : t('verify.submitConfirm')}
          </button>
        </div>
      )}
    </form>
  )
}
