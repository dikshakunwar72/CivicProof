import { Eye, EyeOff, type LucideIcon } from 'lucide-react'
import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { useI18n } from '../i18n'

export const inputClass =
  'w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm shadow-xs transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-4 focus:ring-tint-strong focus:outline-none disabled:bg-slate-100'

export const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-linear-to-b from-brand-500 to-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-900/25 ring-1 ring-brand-700 transition ring-inset hover:from-brand-600 hover:to-brand-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60'

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: ReactNode
  /** Small icon inside the input, on the left */
  icon?: LucideIcon
  /** Something on the right of the input, e.g. a show-password button */
  trailing?: ReactNode
}

/** A labelled text input. Clicking the label focuses the input (accessibility). */
export function Field({ label, hint, icon: Icon, trailing, id, ...inputProps }: FieldProps) {
  const inputId = id ?? inputProps.name
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold text-slate-700">
        {label}
        {inputProps.required && <span className="text-red-600"> *</span>}
      </label>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />}
        <input id={inputId} className={`${inputClass} ${Icon ? 'pl-10' : ''} ${trailing ? 'pr-11' : ''}`} {...inputProps} />
        {trailing && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
      </div>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

/** A password field with an eye button to show what was typed (fewer typos on phones). */
export function PasswordField(props: Omit<FieldProps, 'type' | 'trailing'>) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  return (
    <Field {...props} type={visible ? 'text' : 'password'}
      trailing={
        <button type="button" onClick={() => setVisible((v) => !v)}
          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label={visible ? t('form.hidePassword') : t('form.showPassword')} aria-pressed={visible}>
          <Icon className="h-4 w-4" aria-hidden />
        </button>
      } />
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm whitespace-pre-line text-red-800" role="alert">
      {message}
    </p>
  )
}
