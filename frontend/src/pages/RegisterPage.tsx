import { Loader2, UserPlus } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import type { RegisterData } from '../api/auth'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Field, FormError, primaryButton } from '../components/Form'
import { usePageTitle } from '../lib/hooks'

const EMPTY: RegisterData = { username: '', email: '', password: '', first_name: '', last_name: '', phone: '' }

export function RegisterPage() {
  usePageTitle('Sign up')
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
    <div className="mx-auto max-w-md space-y-6 pt-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-brand-900">Create a citizen account</h1>
        <p className="text-sm text-slate-600">Free, and it takes under a minute.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <FormError message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" name="first_name" autoComplete="given-name" value={form.first_name} onChange={onChange} />
          <Field label="Last name" name="last_name" autoComplete="family-name" value={form.last_name} onChange={onChange} />
        </div>
        <Field label="Username" name="username" autoComplete="username" required value={form.username} onChange={onChange} />
        <Field label="Email" name="email" type="email" autoComplete="email" required value={form.email} onChange={onChange} />
        <Field label="Phone" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={onChange}
          hint="Optional. Only used by authorities if they need to clarify your report." />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8}
          value={form.password} onChange={onChange} hint="At least 8 characters, not too common, not only numbers." />
        <button type="submit" disabled={submitting} className={`${primaryButton} w-full`}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserPlus className="h-4 w-4" aria-hidden />}
          Create account
        </button>
        <p className="text-center text-sm text-slate-600">
          Already registered? <Link to="/login" className="font-medium text-brand-600 hover:underline">Log in</Link>
        </p>
      </form>
    </div>
  )
}
