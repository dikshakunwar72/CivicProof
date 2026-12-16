import { Loader2, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { createIssue, uploadIssueImage } from '../api/issues'
import { Field, FormError, inputClass, primaryButton } from '../components/Form'
import { LocationPicker } from '../components/LocationPicker'
import { PhotoPicker, type Photo } from '../components/PhotoPicker'
import { CATEGORIES } from '../lib/labels'
import type { LatLng } from '../lib/map'
import type { Category } from '../types'
import { usePageTitle } from '../lib/hooks'

export function ReportIssuePage() {
  usePageTitle('Report an issue')
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [area, setArea] = useState('')
  const [location, setLocation] = useState<LatLng | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<string | null>(null) // non-null while submitting

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!category) return setError('Please choose a category.')
    if (!location) return setError('Please mark the location on the map.')
    setError(null)

    try {
      // 1) Create the issue (JSON). The backend sets reporter, status and the first timeline event.
      setProgress('Submitting report…')
      const issue = await createIssue({
        title, description, category, area,
        // The backend stores 6 decimal places (about 10 cm), so send exactly that
        latitude: location.lat.toFixed(6),
        longitude: location.lng.toFixed(6),
      })

      // 2) Upload photos one by one (multipart). The report is already saved, so a failed photo isn't fatal.
      let failed = 0
      for (const [i, photo] of photos.entries()) {
        setProgress(`Uploading photo ${i + 1} of ${photos.length}…`)
        try {
          await uploadIssueImage(issue.case_id, photo.file)
        } catch {
          failed += 1
        }
      }
      photos.forEach((p) => URL.revokeObjectURL(p.preview))

      // 3) Go to the new public case page
      navigate(`/issues/${issue.case_id}`, {
        state: { notice: failed
          ? `Your report ${issue.case_id} was submitted, but ${failed} photo(s) could not be uploaded.`
          : `Thank you! Your report is public as ${issue.case_id}.` },
      })
    } catch (err) {
      setError(errorMessage(err))
      setProgress(null)
    }
  }

  const submitting = progress !== null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Report an issue</h1>
        <p className="text-sm text-slate-600">
          Your report becomes a public case with its own ID and timeline, so everyone can follow what happens next.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <FormError message={error} />

        <Field label="Title" name="title" required maxLength={200} placeholder="e.g. Deep pothole near Chaubiskothi chowk"
          value={title} onChange={(e) => setTitle(e.target.value)} disabled={submitting} />

        <div className="space-y-1">
          <label htmlFor="category" className="block text-sm font-medium text-slate-700">
            Category<span className="text-red-600"> *</span>
          </label>
          <select id="category" required value={category} disabled={submitting}
            onChange={(e) => setCategory(e.target.value as Category)} className={inputClass}>
            <option value="" disabled>Choose a category…</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="description" className="block text-sm font-medium text-slate-700">
            Description<span className="text-red-600"> *</span>
          </label>
          <textarea id="description" required rows={4} value={description} disabled={submitting}
            onChange={(e) => setDescription(e.target.value)} className={inputClass}
            placeholder="What is the problem, how serious is it, and since when?" />
        </div>

        <div className="space-y-1">
          <span className="block text-sm font-medium text-slate-700">Location<span className="text-red-600"> *</span></span>
          <LocationPicker value={location} onChange={setLocation} />
        </div>

        <Field label="Area / ward" name="area" maxLength={120} placeholder="e.g. Ward 10, Chaubiskothi"
          hint="Helps people filter issues in their neighbourhood." value={area}
          onChange={(e) => setArea(e.target.value)} disabled={submitting} />

        <div className="space-y-1">
          <span className="block text-sm font-medium text-slate-700">Photos</span>
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </div>

        <button type="submit" disabled={submitting} className={`${primaryButton} w-full`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          {progress ?? 'Submit report'}
        </button>
      </form>
    </div>
  )
}
