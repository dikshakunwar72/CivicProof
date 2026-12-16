import { Building2, Camera, Loader2, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { assignIssue, changeStatus, listDepartments, listStaff, submitEvidence } from '../api/authority'
import { errorMessage } from '../api/client'
import { useI18n, type MessageKey } from '../i18n'
import { useApi } from '../lib/hooks'
import { STATUS_ACTIONS } from '../lib/labels'
import type { IssueDetail, Status } from '../types'
import { FormError, inputClass, primaryButton } from './Form'
import { PhotoPicker, type Photo } from './PhotoPicker'

interface Props {
  issue: IssueDetail
  onUpdated: (issue: IssueDetail) => void
}

/**
 * Shown on the case page to authority staff only. Which buttons appear is decided
 * by the BACKEND (available_status_changes / can_assign), so the rules live in one place.
 */
export function AuthorityPanel({ issue, onUpdated }: Props) {
  const { t } = useI18n()
  const actions = issue.available_status_changes
  if (!issue.can_assign && actions.length === 0 && !issue.can_submit_evidence) {
    const waiting = issue.status === 'awaiting_verification'
    return (
      <section className="card p-6 text-sm text-slate-600">
        <PanelTitle />
        {waiting
          ? t('ap.waiting')
          : t('ap.nothing')}
      </section>
    )
  }

  return (
    <section className="rounded-lg border border-tint-strong bg-tint/40 p-6">
      <PanelTitle />
      {/* divide-y draws a line BETWEEN the forms that are shown */}
      <div className="divide-y divide-tint-strong [&>*]:py-5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
        {issue.can_submit_evidence && <EvidenceForm issue={issue} onUpdated={onUpdated} />}
        {actions.length > 0 && <StatusActions issue={issue} actions={actions} onUpdated={onUpdated} />}
        {issue.can_assign && <AssignForm issue={issue} onUpdated={onUpdated} />}
      </div>
    </section>
  )
}

function PanelTitle() {
  const { t } = useI18n()
  return (
    <h2 className="mb-3 flex items-center gap-2 font-semibold text-ink">
      <ShieldCheck className="h-5 w-5 text-link" aria-hidden /> {t('ap.title')}
    </h2>
  )
}

/** The "after" photo and what was done. Citizens then confirm or dispute it. */
function EvidenceForm({ issue, onUpdated }: Props) {
  const { t } = useI18n()
  const [photos, setPhotos] = useState<Photo[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (photos.length === 0) {
      setError(t('ap.evNeedPhoto'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      const updated = await submitEvidence(issue.case_id, photos[0].file, note)
      photos.forEach((p) => URL.revokeObjectURL(p.preview))
      onUpdated(updated)
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
        <Camera className="h-4 w-4 text-slate-400" aria-hidden /> {t('ap.evTitle')}
      </p>
      <PhotoPicker photos={photos} onChange={setPhotos} max={1} hint={t('ap.evHint')} />
      <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} required minLength={10}
        className={inputClass} aria-label={t('ap.evNoteLabel')}
        placeholder={t('ap.evNotePh')} />
      <FormError message={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {t('ap.evSubmit')}
      </button>
      <p className="text-xs text-slate-500">{t('ap.evNotClosed')}</p>
    </form>
  )
}

function StatusActions({ issue, actions, onUpdated }: Props & { actions: Status[] }) {
  const [selected, setSelected] = useState<Status | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const needsNote = selected === 'rejected'
  const { t, status: statusLabel } = useI18n()
  // Button text for moving TO a status, e.g. "Start review"
  const actionLabel = (s: Status) => (STATUS_ACTIONS[s] ? t(`action.${s}` as MessageKey) : statusLabel(s))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    setSaving(true)
    setError(null)
    try {
      onUpdated(await changeStatus(issue.case_id, selected, note))
      setSelected(null)
      setNote('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm font-medium text-slate-700">{t('ap.stTitle')}</p>
      <div className="flex flex-wrap gap-2">
        {actions.map((status) => {
          const action = STATUS_ACTIONS[status] ?? { tone: 'primary' as const }
          const active = selected === status
          const tone = action.tone === 'danger'
            ? (active ? 'bg-red-600 text-white ring-red-600' : 'bg-surface text-red-700 ring-red-300 hover:bg-red-50')
            : (active ? 'bg-brand-600 text-white ring-brand-600' : 'bg-surface text-accent ring-brand-500 hover:bg-tint')
          return (
            <button key={status} type="button" onClick={() => setSelected(active ? null : status)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ring-1 ${tone}`} aria-pressed={active}>
              {actionLabel(status)}
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="space-y-2">
          <label htmlFor="status-note" className="block text-xs text-slate-600">
            {t('ap.stNote')} {needsNote ? <span className="text-red-600">{t('ap.stRequiredWhy')}</span> : t('ap.stOptional')}
          </label>
          <textarea id="status-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)}
            required={needsNote} className={inputClass}
            placeholder={needsNote ? t('ap.stPhReject') : t('ap.stPhNote')} />
          <FormError message={error} />
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {t('ap.stConfirm', { action: actionLabel(selected) })}
          </button>
        </div>
      )}
    </form>
  )
}

function AssignForm({ issue, onUpdated }: Props) {
  const { t, auto } = useI18n()
  const departments = useApi('departments', listDepartments)
  const staff = useApi('staff', listStaff)
  const [department, setDepartment] = useState(issue.department_id?.toString() ?? '')
  const [person, setPerson] = useState(issue.assigned_to_id?.toString() ?? '')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onUpdated(await assignIssue(issue.case_id, Number(department), person ? Number(person) : null, note))
      setNote('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const willChangeStatus = issue.status === 'submitted' || issue.status === 'under_review'

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
        <Building2 className="h-4 w-4 text-slate-400" aria-hidden />
        {issue.department ? t('ap.asReassignTitle') : t('ap.asAssignTitle')}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <select required value={department} onChange={(e) => setDepartment(e.target.value)}
          className={inputClass} aria-label={t('ap.asDepartment')} disabled={departments.loading}>
          <option value="" disabled>{departments.loading ? t('state.loading') : t('ap.asChooseDept')}</option>
          {departments.data?.map((d) => <option key={d.id} value={d.id}>{auto(d.municipality)} · {auto(d.name)}</option>)}
        </select>
        <select value={person} onChange={(e) => setPerson(e.target.value)}
          className={inputClass} aria-label={t('ap.asStaff')} disabled={staff.loading}>
          <option value="">{t('ap.asNoPerson')}</option>
          {staff.data?.map((u) => (
            <option key={u.id} value={u.id}>{[u.first_name, u.last_name].join(' ').trim() || u.username}</option>
          ))}
        </select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass}
        placeholder={t('ap.asNotePh')} aria-label={t('ap.asNoteLabel')} />
      <FormError message={error ?? departments.error ?? staff.error ?? null} />
      <button type="submit" disabled={saving || !department} className={primaryButton}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {willChangeStatus
          ? t(issue.department ? 'ap.asReassignAndMark' : 'ap.asAssignAndMark')
          : t(issue.department ? 'ap.asReassign' : 'ap.asAssign')}
      </button>
    </form>
  )
}
