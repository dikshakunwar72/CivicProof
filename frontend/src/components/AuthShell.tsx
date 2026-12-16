import { BadgeCheck, Building2, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import { Contours, Ridge } from './Decor'

interface Props {
  title: string
  subtitle: string
  children: ReactNode
}

/**
 * Two-panel layout for log in / sign up. Left (desktop): the promise, shown as a small
 * example case where the authority's claim and the citizens' confirmation are separate.
 * Phones get a short dark banner with the same message above the form.
 */
export function AuthShell({ title, subtitle, children }: Props) {
  const { t } = useI18n()
  return (
    <div className="rise mx-auto grid max-w-5xl overflow-hidden rounded-3xl bg-surface shadow-lift ring-1 ring-slate-200/80 lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative isolate hidden flex-col gap-8 overflow-hidden bg-brand-950 p-10 pb-36 text-white lg:flex">
        <Contours />
        <span className="absolute -top-24 -right-24 -z-10 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" aria-hidden />
        <span className="absolute bottom-10 -left-20 -z-10 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" aria-hidden />

        <span className="flex items-center gap-2 font-extrabold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
            <ShieldCheck className="h-5 w-5 text-brand-200" aria-hidden />
          </span>
          CivicProof
        </span>

        <div className="space-y-3">
          <p className="text-[2rem] leading-tight font-extrabold tracking-tight">
            {t('auth.promise1')}<span className="text-amber-300">{t('auth.promise2')}</span>
          </p>
          <p className="text-brand-100/80">{t('auth.join')}</p>
        </div>

        <ClaimVsProof />

        <Ridge className="absolute inset-x-0 bottom-0 h-28 w-full" />
      </aside>

      <div>
        {/* Phones and tablets: the same message as a short banner */}
        <div className="relative isolate overflow-hidden bg-brand-950 px-6 pt-6 pb-14 text-white lg:hidden">
          <Contours />
          <p className="relative text-xl leading-snug font-extrabold">
            {t('auth.promise1')}<span className="text-amber-300">{t('auth.promise2')}</span>
          </p>
          <Ridge className="absolute inset-x-0 bottom-0 h-12 w-full" />
        </div>

        <div className="space-y-6 p-6 sm:p-10">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
            <p className="text-sm text-slate-600">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

/** An illustration (not real data): the two separate answers every case needs. */
function ClaimVsProof() {
  const { t } = useI18n()
  return (
    <figure className="space-y-3 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 backdrop-blur-sm">
      <figcaption className="text-[11px] font-semibold tracking-wider text-brand-200/70 uppercase">{t('auth.howCloses')}</figcaption>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
          <Building2 className="h-5 w-5 text-brand-100" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block text-xs text-brand-200/80">{t('auth.authoritySays')}</span>
          <span className="block font-semibold">{t('auth.claimQuote')}</span>
        </p>
        <span className="rounded-full bg-violet-400/15 px-2.5 py-1 text-xs font-semibold text-violet-300 ring-1 ring-violet-300/30">{t('auth.claimed')}</span>
      </div>
      <div className="ml-5 h-4 border-l border-dashed border-white/25" aria-hidden />
      <div className="flex items-center gap-3">
        <span className="flex shrink-0 -space-x-2.5" aria-hidden>
          {['S', 'R'].map((letter, i) => (
            <span key={letter} className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ring-2 ring-brand-950 ${
              i === 0 ? 'bg-brand-200 text-brand-900' : 'bg-amber-300 text-amber-950'}`}>{letter}</span>
          ))}
        </span>
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block text-xs text-brand-200/80">{t('auth.citizensSay')}</span>
          <span className="block font-semibold">{t('auth.citizenQuote')}</span>
        </p>
        <span className="flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-300/30">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> {t('auth.verified')}
        </span>
      </div>
    </figure>
  )
}
