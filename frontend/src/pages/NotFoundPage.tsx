import { Link } from 'react-router'
import { usePageTitle } from '../lib/hooks'

export function NotFoundPage() {
  usePageTitle('Page not found')
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-bold text-brand-600">404</p>
      <p className="mt-2 text-slate-600">This page doesn't exist.</p>
      <Link to="/" className="mt-4 inline-block text-sm text-brand-600 hover:underline">Back to issues</Link>
    </div>
  )
}
