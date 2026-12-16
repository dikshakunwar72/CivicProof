import { BadgeCheck, Camera, ListChecks, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'

const POINTS = [
  { icon: Camera, text: 'Report a problem with a photo and a map pin' },
  { icon: ListChecks, text: 'Follow every official action on a public timeline' },
  { icon: BadgeCheck, text: 'Confirm or dispute the fix with your own eyes' },
]

interface Props {
  title: string
  subtitle: string
  children: ReactNode
}

/** Two-panel layout for log in / sign up: the promise on the left (desktop only), the form on the right. */
export function AuthShell({ title, subtitle, children }: Props) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl bg-white shadow-lift ring-1 ring-slate-200/80 lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-950 p-10 text-white lg:flex">
        {/* Soft glow shapes for depth */}
        <span className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" aria-hidden />
        <span className="absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" aria-hidden />
        <div className="relative space-y-4">
          <ShieldCheck className="h-10 w-10 text-brand-300" aria-hidden />
          <p className="text-3xl leading-tight font-extrabold">A fix only counts when citizens confirm it.</p>
          <p className="text-brand-100/80">Join the people across Nepal keeping public works honest, one report at a time.</p>
        </div>
        <ul className="relative space-y-4 text-sm">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <Icon className="h-5 w-5 text-brand-200" aria-hidden />
              </span>
              <span className="text-brand-50">{text}</span>
            </li>
          ))}
        </ul>
      </aside>

      <div className="space-y-6 p-6 sm:p-10">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-950">{title}</h1>
          <p className="text-sm text-slate-600">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  )
}
