import { AlertTriangle, Inbox, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n'

// Every screen that loads data has three extra states: loading, error and empty.
// Sharing these components keeps them consistent everywhere.

export function Loading({ text }: { text?: string }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-500" role="status">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      {text ?? t('state.loading')}
    </div>
  )
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-6 text-center text-red-800" role="alert">
      <AlertTriangle className="h-6 w-6" aria-hidden />
      <p className="whitespace-pre-line text-sm">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="rounded-md bg-surface px-3 py-1.5 text-sm font-medium ring-1 ring-red-300 hover:bg-red-100">
          {t('state.tryAgain')}
        </button>
      )}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-surface p-10 text-center">
      <Inbox className="h-8 w-8 text-slate-400" aria-hidden />
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="text-sm text-slate-500">{children}</div>}
    </div>
  )
}
