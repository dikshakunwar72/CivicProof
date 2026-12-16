import { ArrowRight, Loader2, Lock, LogIn, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { AuthShell } from '../components/AuthShell'
import { Field, FormError, PasswordField, primaryButton } from '../components/Form'
import { useI18n } from '../i18n'
import { usePageTitle } from '../lib/hooks'

export function LoginPage() {
  const { t, role } = useI18n()
  usePageTitle(t('login.pageTitle'))
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={from} replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault() // stop the browser's default full-page form submit
    setError(null)
    setSubmitting(true)
    try {
      await login(username, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function quickLogin(demoUser: string) {
    setUsername(demoUser)
    setPassword(DEMO_PASSWORD)
    setError(null)
    setSubmitting(true)
    try {
      await login(demoUser, DEMO_PASSWORD)
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title={t('login.title')} subtitle={t('login.subtitle')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />
        <Field label={t('login.username')} name="username" autoComplete="username" required icon={User}
          value={username} onChange={(e) => setUsername(e.target.value)} />
        <PasswordField label={t('login.password')} name="password" autoComplete="current-password" required icon={Lock}
          value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" disabled={submitting} className={`${primaryButton} w-full py-3`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogIn className="h-4 w-4" aria-hidden />}
          {t('login.submit')}
        </button>
        <p className="text-center text-sm text-slate-600">
          {t('login.new')} <Link to="/register" className="font-semibold text-link hover:underline">{t('login.create')}</Link>
        </p>
      </form>

      {/* Demo mode: judges and testers can try each role with one click */}
      <div className="space-y-3">
        <p className="flex items-center gap-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          <span className="h-px flex-1 bg-slate-200" aria-hidden /> {t('login.demo')} <span className="h-px flex-1 bg-slate-200" aria-hidden />
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {DEMO_USERS.map((d) => (
            <button key={d.username} type="button" disabled={submitting} onClick={() => quickLogin(d.username)}
              className="group flex items-center gap-3 rounded-2xl bg-surface p-3 text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-soft hover:ring-brand-300 disabled:opacity-60">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${d.colours}`} aria-hidden>
                {d.name.charAt(0)}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-sm font-semibold text-slate-900">{d.name}</span>
                <span className="block text-xs text-slate-500">{d.role === 'officer' ? t('login.officer') : role('citizen')}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-link" aria-hidden />
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-slate-500">{t('login.demoPassword')} <code className="font-semibold text-slate-700">{DEMO_PASSWORD}</code></p>
      </div>
    </AuthShell>
  )
}

const DEMO_PASSWORD = 'CivicProof@2026'
const DEMO_USERS = [
  { username: 'citizen1', name: 'Sita Sharma', role: 'citizen', colours: 'bg-tint-strong text-accent' },
  { username: 'officer', name: 'Hari Adhikari', role: 'officer', colours: 'bg-amber-100 text-amber-800' },
]
