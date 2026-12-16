import { Check, X } from 'lucide-react'
import { useI18n, type MessageKey } from '../i18n'
import type { Status } from '../types'

type StepState = 'done' | 'current' | 'todo' | 'problem'

const STEPS: MessageKey[] = ['progress.reported', 'progress.reviewed', 'progress.assigned', 'progress.workStarted', 'progress.fixClaimed', 'progress.citizensVerified']

// How far along the journey each status is (index into STEPS)
const POSITION: Record<Status, number> = {
  submitted: 0, under_review: 1, assigned: 2, in_progress: 3,
  awaiting_verification: 4, disputed: 4, verified: 5, rejected: 1,
}

/**
 * The journey of a case at a glance: anyone can see how far it has come and what happens next.
 * A dispute shows as a red "Fix disputed" step; a rejected report stops after review.
 */
export function CaseProgress({ status }: { status: Status }) {
  const { t, num } = useI18n()
  const at = POSITION[status]
  const labels = [...STEPS]
  if (status === 'disputed') labels[4] = 'progress.fixDisputed'
  if (status === 'rejected') labels.splice(2, 4, 'progress.rejected')

  const stateOf = (i: number): StepState => {
    if (status === 'verified') return 'done'
    if ((status === 'disputed' && i === 4) || (status === 'rejected' && i === 2)) return 'problem'
    if (status === 'rejected') return i < 2 ? 'done' : 'todo'
    if (i < at) return 'done'
    return i === at ? 'current' : 'todo'
  }

  return (
    <ol className="flex w-full items-start" aria-label={t('progress.label')}>
      {labels.map((label, i) => {
        const state = stateOf(i)
        const last = i === labels.length - 1
        return (
          <li key={label} className="relative flex flex-1 flex-col items-center text-center"
            aria-current={state === 'current' ? 'step' : undefined}>
            {/* The line to the next step: filled once this step is done */}
            {!last && (
              <span className={`absolute top-3.5 left-1/2 h-0.5 w-full ${state === 'done' ? 'bg-brand-500' : 'bg-slate-200'}`} aria-hidden />
            )}
            <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ring-4 ring-surface ${DOT[state]}`}>
              {state === 'done' ? <Check className="h-4 w-4" aria-hidden />
                : state === 'problem' ? <X className="h-4 w-4" aria-hidden />
                  : num(i + 1)}
            </span>
            <span className={`mt-2 px-0.5 text-[11px] leading-tight font-semibold sm:text-xs ${TEXT[state]}`}>
              {t(label)}
              <span className="sr-only"> ({t(state === 'todo' ? 'progress.notYet' : state === 'current' ? 'progress.current' : state === 'done' ? 'progress.done' : 'progress.problem')})</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

const DOT: Record<StepState, string> = {
  done: 'bg-brand-500 text-white',
  current: 'bg-surface text-accent ring-tint-strong! border-2 border-brand-500',
  todo: 'bg-slate-100 text-slate-400',
  problem: 'bg-red-600 text-white',
}

const TEXT: Record<StepState, string> = {
  done: 'text-slate-700',
  current: 'text-accent',
  todo: 'text-slate-400',
  problem: 'text-red-700',
}
