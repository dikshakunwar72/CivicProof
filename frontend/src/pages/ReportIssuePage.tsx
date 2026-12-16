import { BadgeCheck, Building2, Camera, ClipboardList, Hammer, Lightbulb, Loader2, Megaphone, Send } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { createIssue, uploadIssueImage } from '../api/issues'
import { Field, FormError, inputClass, primaryButton } from '../components/Form'
import { LocationPicker } from '../components/LocationPicker'
import { PageHeader } from '../components/PageHeader'
import { PhotoPicker, type Photo } from '../components/PhotoPicker'
import { usePageTitle } from '../lib/hooks'
import { CATEGORY_ICONS } from '../lib/icons'
import { CATEGORIES } from '../lib/labels'
import type { LatLng } from '../lib/map'
import type { Category } from '../types'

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
    <div className="rise space-y-6">
      <PageHeader overlap eyebrow="New public case" icon={Megaphone} title="Report an issue"
        subtitle="Your report becomes a public case with its own ID and timeline, so everyone can follow what happens next." />

      <div className="relative -mt-16 grid items-start gap-6 px-3 sm:-mt-20 sm:px-6 lg:grid-cols-[1fr_300px]">
        <form onSubmit={handleSubmit} className="card divide-y divide-slate-100">
          <Step n={1} title="What's the problem?">
            <FormError message={error} />

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-slate-700">Category<span className="text-red-600"> *</span></legend>
              {/* Big tappable tiles instead of a dropdown: radio buttons, hidden, with styled labels */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CATEGORIES.map((c) => {
                  const Icon = CATEGORY_ICONS[c.value]
                  return (
                    <label key={c.value} className="cursor-pointer">
                      <input type="radio" name="category" value={c.value} required disabled={submitting}
                        checked={category === c.value} onChange={() => setCategory(c.value)} className="peer sr-only" />
                      <span className="flex h-full flex-col items-center gap-1.5 rounded-xl bg-white px-2 py-3 text-center text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-checked:ring-2 peer-checked:ring-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 hover:ring-slate-300">
                        <Icon className="h-5 w-5" aria-hidden />
                        {c.label}
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <Field label="Title" name="title" required maxLength={200} placeholder="e.g. Deep pothole near Chaubiskothi chowk"
              value={title} onChange={(e) => setTitle(e.target.value)} disabled={submitting} />

            <div className="space-y-1.5">
              <label htmlFor="description" className="block text-sm font-semibold text-slate-700">
                Description<span className="text-red-600"> *</span>
              </label>
              <textarea id="description" required rows={4} value={description} disabled={submitting}
                onChange={(e) => setDescription(e.target.value)} className={inputClass}
                placeholder="What is the problem, how serious is it, and since when?" />
            </div>
          </Step>

          <Step n={2} title="Where is it?">
            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-slate-700">Location<span className="text-red-600"> *</span></span>
              <LocationPicker value={location} onChange={setLocation} />
            </div>
            <Field label="Area / ward" name="area" maxLength={120} placeholder="e.g. Ward 10, Chaubiskothi"
              hint="Helps people filter issues in their neighbourhood." value={area}
              onChange={(e) => setArea(e.target.value)} disabled={submitting} />
          </Step>

          <Step n={3} title="Add photos" optional>
            <PhotoPicker photos={photos} onChange={setPhotos} />
          </Step>

          <div className="p-5 sm:p-7">
            <button type="submit" disabled={submitting} className={`${primaryButton} w-full py-3`}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              {progress ?? 'Submit report'}
            </button>
          </div>
        </form>

        <WhatHappensNext />
      </div>
    </div>
  )
}

function Step({ n, title, optional = false, children }: { n: number; title: string; optional?: boolean; children: ReactNode }) {
  return (
    <section className="space-y-4 p-5 sm:p-7">
      <h2 className="flex items-center gap-3 text-lg font-bold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-950 text-sm font-extrabold text-amber-300">{n}</span>
        {title}
        {optional && <span className="text-xs font-medium text-slate-400">optional</span>}
      </h2>
      {children}
    </section>
  )
}

const NEXT = [
  { icon: ClipboardList, title: 'It goes public', text: 'Your case gets an ID and a timeline anyone can follow.' },
  { icon: Building2, title: 'Officials review it', text: 'They assign a department. Every action is time-stamped.' },
  { icon: Hammer, title: 'They fix it', text: 'They must post a photo as proof when the work is done.' },
  { icon: BadgeCheck, title: 'You decide', text: 'The case only closes when you or your neighbours confirm the fix.' },
]

/** The side panel: sets expectations, and is the product's promise in four steps. */
function WhatHappensNext() {
  return (
    <aside className="space-y-4 lg:sticky lg:top-24">
      <div className="card p-5">
        <h2 className="font-bold text-slate-900">What happens next</h2>
        <ol className="mt-4 space-y-4">
          {NEXT.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative flex gap-3">
              {/* The line joining the steps */}
              {i < NEXT.length - 1 && <span className="absolute top-9 bottom-[-1rem] left-4 w-px bg-slate-200" aria-hidden />}
              <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                i === NEXT.length - 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{title}</p>
                <p className="text-xs text-slate-500">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
        <Lightbulb className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
        <p><strong>Tip:</strong> a clear photo from a few steps back shows the size of the problem and helps the team find it.</p>
      </div>
      <p className="flex items-center gap-2 px-1 text-xs text-slate-500">
        <Camera className="h-3.5 w-3.5" aria-hidden /> Avoid photographing people's faces or number plates.
      </p>
    </aside>
  )
}
