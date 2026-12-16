import { ImagePlus, X } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'

const MAX_MB = 8
const ACCEPT = 'image/jpeg,image/png,image/webp'

/** A chosen file plus a temporary local URL to preview it before uploading. */
export interface Photo {
  file: File
  preview: string
}

interface Props {
  photos: Photo[]
  onChange: (photos: Photo[]) => void
  max?: number
  /** Replaces the default help text under the picker */
  hint?: string
}

/** Choose up to `max` photos, with previews and client-side checks (the backend checks again). */
export function PhotoPicker({ photos, onChange, max = 5, hint }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  function handleSelect(e: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(e.target.files ?? [])
    e.target.value = '' // allow choosing the same file again later
    const valid = chosen.filter((f) => f.size <= MAX_MB * 1024 * 1024 && ACCEPT.includes(f.type))
    const room = max - photos.length
    const added = valid.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) }))

    setError(
      valid.length < chosen.length ? `Some files were skipped: only JPEG, PNG or WebP up to ${MAX_MB} MB.`
        : valid.length > room ? `You can add at most ${max} photos.`
          : null,
    )
    onChange([...photos, ...added])
  }

  function remove(index: number) {
    URL.revokeObjectURL(photos[index].preview) // free the memory used by the preview
    onChange(photos.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo, i) => (
          <div key={photo.preview} className="relative">
            <img src={photo.preview} alt={`Selected photo ${i + 1}`} className="h-24 w-full rounded-md object-cover" />
            <button type="button" onClick={() => remove(i)}
              className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
              aria-label={`Remove photo ${i + 1}`}>
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {photos.length < max && (
          <button type="button" onClick={() => inputRef.current?.click()}
            className="flex h-24 flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand-500 hover:text-brand-600">
            <ImagePlus className="h-6 w-6" aria-hidden />
            Add photo
          </button>
        )}
      </div>
      {/* On phones this offers the camera as well as the gallery */}
      <input ref={inputRef} type="file" accept={ACCEPT} multiple={max > 1} className="hidden" onChange={handleSelect} />
      <p className="text-xs text-slate-500">
        {hint ?? `Up to ${max} photos, ${MAX_MB} MB each. A clear photo helps the authority act faster.`}
      </p>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  )
}
