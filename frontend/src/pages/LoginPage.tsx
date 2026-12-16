import { Loader2, LogIn } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Field, FormError, primaryButton } from '../components/Form'
import { usePageTitle } from '../lib/hooks'

export function LoginPage() {
  usePageTitle('Log in')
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

  return (
    <div className="mx-auto max-w-sm space-y-6 pt-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-brand-900">Log in</h1>
        <p className="text-sm text-slate-600">Report issues and verify fixes in your area.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <FormError message={error} />
        <Field label="Username" name="username" autoComplete="username" required
          value={username} onChange={(e) => setUsername(e.target.value)} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" disabled={submitting} className={`${primaryButton} w-full`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <LogIn className="h-4 w-4" aria-hidden />}
          Log in
        </button>
        <p className="text-center text-sm text-slate-600">
          New here? <Link to="/register" className="font-medium text-brand-600 hover:underline">Create an account</Link>
        </p>
      </form>

      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
        <p className="mb-1 font-semibold text-slate-700">Demo accounts (password: CivicProof@2026)</p>
        <p><code>citizen1</code>, <code>citizen2</code>: citizens · <code>officer</code>: authority staff</p>
      </div>
    </div>
  )
}
