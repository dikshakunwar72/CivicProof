import { Building2, Camera, Loader2, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { assignIssue, changeStatus, listDepartments, listStaff, submitEvidence } from '../api/authority'
import { errorMessage } from '../api/client'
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
  const actions = issue.available_status_changes
  if (!issue.can_assign && actions.length === 0 && !issue.can_submit_evidence) {
    const waiting = issue.status === 'awaiting_verification'
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
        <PanelTitle />
        {waiting
          ? 'Evidence submitted. Waiting for citizens to confirm or dispute the fix. Officials cannot verify their own work.'
          : 'No authority action is needed right now.'}
      </section>
    )
  }

  return (
    <section className="rounded-lg border border-brand-100 bg-brand-50/40 p-6">
      <PanelTitle />
      {/* divide-y draws a line BETWEEN the forms that are shown */}
      <div className="divide-y divide-brand-100 [&>*]:py-5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
        {issue.can_submit_evidence && <EvidenceForm issue={issue} onUpdated={onUpdated} />}
        {actions.length > 0 && <StatusActions issue={issue} actions={actions} onUpdated={onUpdated} />}
        {issue.can_assign && <AssignForm issue={issue} onUpdated={onUpdated} />}
      </div>
    </section>
  )
}

function PanelTitle() {
  return (
    <h2 className="mb-3 flex items-center gap-2 font-semibold text-brand-900">
      <ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden /> Authority actions
    </h2>
  )
}

/** The "after" photo and what was done. Citizens then confirm or dispute it. */
function EvidenceForm({ issue, onUpdated }: Props) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (photos.length === 0) {
      setError('Add an "after" photo: citizens will compare it with the original report.')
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
        <Camera className="h-4 w-4 text-slate-400" aria-hidden /> Work finished? Submit completion evidence
      </p>
      <PhotoPicker photos={photos} onChange={setPhotos} max={1} hint="One clear photo of the repaired site, taken from the same spot as the report if possible." />
      <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} required minLength={10}
        className={inputClass} aria-label="What was done"
        placeholder="What was done? e.g. Pothole filled with hot-mix asphalt and compacted" />
      <FormError message={error} />
      <button type="submit" disabled={saving} className={primaryButton}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Submit evidence for citizen verification
      </button>
      <p className="text-xs text-slate-500">The case will NOT be closed until citizens confirm the fix.</p>
    </form>
  )
}

function StatusActions({ issue, actions, onUpdated }: Props & { actions: Status[] }) {
  const [selected, setSelected] = useState<Status | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const needsNote = selected === 'rejected'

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
      <p className="text-sm font-medium text-slate-700">Update status</p>
      <div className="flex flex-wrap gap-2">
        {actions.map((status) => {
          const action = STATUS_ACTIONS[status] ?? { label: status, tone: 'primary' as const }
          const active = selected === status
          const tone = action.tone === 'danger'
            ? (active ? 'bg-red-600 text-white ring-red-600' : 'bg-white text-red-700 ring-red-300 hover:bg-red-50')
            : (active ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-brand-700 ring-brand-500 hover:bg-brand-50')
          return (
            <button key={status} type="button" onClick={() => setSelected(active ? null : status)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ring-1 ${tone}`} aria-pressed={active}>
              {action.label}
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="space-y-2">
          <label htmlFor="status-note" className="block text-xs text-slate-600">
            Public note {needsNote ? <span className="text-red-600">(required: explain why)</span> : '(optional)'}
          </label>
          <textarea id="status-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)}
            required={needsNote} className={inputClass}
            placeholder={needsNote ? 'e.g. Duplicate of CP-00003' : 'e.g. Repair crew scheduled for Monday'} />
          <FormError message={error} />
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Confirm: {STATUS_ACTIONS[selected]?.label ?? selected}
          </button>
        </div>
      )}
    </form>
  )
}

function AssignForm({ issue, onUpdated }: Props) {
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
        {issue.department ? 'Reassign' : 'Assign responsibility'}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <select required value={department} onChange={(e) => setDepartment(e.target.value)}
          className={inputClass} aria-label="Department" disabled={departments.loading}>
          <option value="" disabled>{departments.loading ? 'Loading…' : 'Choose department…'}</option>
          {departments.data?.map((d) => <option key={d.id} value={d.id}>{d.municipality} · {d.name}</option>)}
        </select>
        <select value={person} onChange={(e) => setPerson(e.target.value)}
          className={inputClass} aria-label="Staff member" disabled={staff.loading}>
          <option value="">No specific person</option>
          {staff.data?.map((u) => (
            <option key={u.id} value={u.id}>{[u.first_name, u.last_name].join(' ').trim() || u.username}</option>
          ))}
        </select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass}
        placeholder="Optional public note, e.g. Crew will inspect this week" aria-label="Assignment note" />
      <FormError message={error ?? departments.error ?? staff.error ?? null} />
      <button type="submit" disabled={saving || !department} className={primaryButton}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {issue.department ? 'Reassign' : 'Assign'}{willChangeStatus ? ' and mark as Assigned' : ''}
      </button>
    </form>
  )
}
