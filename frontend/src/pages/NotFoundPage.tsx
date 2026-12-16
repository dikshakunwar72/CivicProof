import { ArrowLeft, Compass, Map as MapIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Contours, Ridge } from '../components/Decor'
import { usePageTitle } from '../lib/hooks'

export function NotFoundPage() {
  usePageTitle('Page not found')
  return (
    <section className="rise relative isolate overflow-hidden rounded-3xl bg-brand-950 px-6 pt-16 pb-40 text-center text-white shadow-lift sm:pb-48">
      <Contours />
      <span className="absolute top-0 left-1/2 -z-10 h-80 w-80 -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl" aria-hidden />
      <Compass className="mx-auto h-10 w-10 text-amber-300" aria-hidden />
      <p className="mt-4 text-7xl font-extrabold tracking-tight sm:text-8xl">404</p>
      <h1 className="mt-2 text-2xl font-bold">This road isn't on our map</h1>
      <p className="mx-auto mt-2 max-w-md text-brand-100/80">
        The page you are looking for doesn't exist, or its link is broken.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-50">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to issues
        </Link>
        <Link to="/map" className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/10">
          <MapIcon className="h-4 w-4" aria-hidden /> Open the map
        </Link>
      </div>
      <Ridge className="absolute inset-x-0 bottom-0 h-28 w-full sm:h-36" />
    </section>
  )
}
