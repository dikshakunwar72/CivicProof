import { ChevronsLeftRight } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../i18n'

interface Photo {
  url: string
  credit?: string
  creditUrl?: string
}

/**
 * Before/after photos stacked on top of each other. Dragging the handle reveals more of one
 * or the other. The control is a real (invisible) range input laid over the photos, so it also
 * works with a keyboard (arrow keys) and screen readers, not only with a mouse or finger.
 */
export function CompareSlider({ before, after }: { before: Photo; after: Photo }) {
  const { t } = useI18n()
  const [pos, setPos] = useState(50) // % of the width showing the BEFORE photo

  return (
    <figure className="space-y-1.5">
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-slate-200 select-none has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-300">
        <img src={after.url} alt={t('proof.altAfter')} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        {/* clip-path hides the right part of the BEFORE photo, uncovering the AFTER photo underneath */}
        <img src={before.url} alt={t('proof.altBefore')} className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} draggable={false} />

        <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white uppercase backdrop-blur">{t('compare.before')}</span>
        <span className="absolute top-3 right-3 rounded-full bg-emerald-600/90 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white uppercase backdrop-blur">{t('compare.after')}</span>

        {/* The divider line and its round handle */}
        <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgb(0_0_0/0.4)]" style={{ left: `${pos}%` }} aria-hidden>
          <span className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-900 shadow-lg">
            <ChevronsLeftRight className="h-5 w-5" />
          </span>
        </div>

        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))}
          aria-label={t('compare.label')}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
      </div>
      <figcaption className="flex flex-wrap justify-between gap-x-4 text-[11px] leading-tight text-slate-500">
        <Credit label={t('compare.before')} photo={before} />
        <Credit label={t('compare.after')} photo={after} />
      </figcaption>
    </figure>
  )
}

function Credit({ label, photo }: { label: string; photo: Photo }) {
  if (!photo.credit) return <span />
  return (
    <span>
      {label}:{' '}
      {photo.creditUrl
        ? <a href={photo.creditUrl} target="_blank" rel="noreferrer" className="hover:underline">{photo.credit}</a>
        : photo.credit}
    </span>
  )
}
