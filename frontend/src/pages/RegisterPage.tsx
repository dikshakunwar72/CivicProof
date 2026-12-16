import { AtSign, Loader2, Lock, Mail, Phone, UserPlus } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import type { RegisterData } from '../api/auth'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { AuthShell } from '../components/AuthShell'
import { Field, FormError, PasswordField, primaryButton } from '../components/Form'
import { useI18n } from '../i18n'
import { usePageTitle } from '../lib/hooks'

const EMPTY: RegisterData = { username: '', email: '', password: '', first_name: '', last_name: '', phone: '' }

export function RegisterPage() {
  const { t } = useI18n()
  usePageTitle(t('register.pageTitle'))
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState<RegisterData>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  // One change handler for every field: uses the input's name to know which key to update
  const onChange = (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await register(form)
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err)) // e.g. "password: This password is too common."
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title={t('register.title')} subtitle={t('register.subtitle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('register.first')} name="first_name" autoComplete="given-name" value={form.first_name} onChange={onChange} />
          <Field label={t('register.last')} name="last_name" autoComplete="family-name" value={form.last_name} onChange={onChange} />
        </div>
        <Field label={t('login.username')} name="username" autoComplete="username" required icon={AtSign} value={form.username} onChange={onChange} />
        <Field label={t('register.email')} name="email" type="email" autoComplete="email" required icon={Mail} value={form.email} onChange={onChange} />
        <Field label={t('register.phone')} name="phone" type="tel" autoComplete="tel" icon={Phone} value={form.phone} onChange={onChange}
          hint={t('register.phoneHint')} />
        <PasswordField label={t('login.password')} name="password" autoComplete="new-password" required minLength={8} icon={Lock}
          value={form.password} onChange={onChange} hint={t('register.passwordHint')} />
        <button type="submit" disabled={submitting} className={`${primaryButton} w-full py-3`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserPlus className="h-4 w-4" aria-hidden />}
          {t('register.submit')}
        </button>
        <p className="text-center text-sm text-slate-600">
          {t('register.already')} <Link to="/login" className="font-semibold text-link hover:underline">{t('register.login')}</Link>
        </p>
      </form>
    </AuthShell>
  )
}
