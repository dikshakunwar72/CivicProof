import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Contours, Ridge } from './Decor'

interface Props {
  eyebrow: string
  icon?: LucideIcon
  title: ReactNode
  subtitle?: ReactNode
  /** Buttons, toggles or stats shown on the right (below the title on phones) */
  aside?: ReactNode
  /** Extra content under the title, still inside the dark band */
  children?: ReactNode
  /** Leave room at the bottom for cards that overlap the band (use -mt-10 on the next element) */
  overlap?: boolean
}

/**
 * The dark band at the top of every inner page: contour lines, a Himalaya ridge along the
 * bottom edge, and the page title. Gives all pages the same identity as the home hero.
 */
export function PageHeader({ eyebrow, icon: Icon, title, subtitle, aside, children, overlap = false }: Props) {
  return (
    <section className={`relative isolate overflow-hidden rounded-3xl bg-brand-950 text-white shadow-lift ${overlap ? 'pb-20 sm:pb-24' : 'pb-16 sm:pb-20'}`}>
      <Contours />
      {/* Two soft glows for depth */}
      <span className="absolute -top-32 right-0 -z-10 h-80 w-80 rounded-full bg-brand-500/25 blur-3xl" aria-hidden />
      <span className="absolute -bottom-24 -left-16 -z-10 h-64 w-64 rounded-full bg-brand-400/15 blur-3xl" aria-hidden />

      <div className="relative flex flex-wrap items-end justify-between gap-6 px-6 pt-8 sm:px-10 sm:pt-10">
        <div className="max-w-2xl space-y-2">
          <p className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-amber-300 uppercase">
            {Icon && <Icon className="h-4 w-4" aria-hidden />} {eyebrow}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{title}</h1>
          {subtitle && <p className="text-brand-100/85">{subtitle}</p>}
        </div>
        {aside && <div className="relative">{aside}</div>}
      </div>
      {children && <div className="relative px-6 pt-6 sm:px-10">{children}</div>}

      <Ridge className="absolute inset-x-0 bottom-0 h-16 w-full sm:h-20" />
    </section>
  )
}
