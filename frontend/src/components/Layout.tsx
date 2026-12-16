import { LogOut, Menu, PlusCircle, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ROLE_LABELS } from '../lib/labels'
import { Contours, Ridge } from './Decor'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

/** The logo: a shield (proof/protection) in a gradient badge, and the name. */
function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-brand-500 to-brand-900 shadow-md shadow-brand-900/25">
        <ShieldCheck className="h-5 w-5 text-white" aria-hidden />
      </span>
      <span className="text-lg font-extrabold tracking-tight text-brand-950">
        Civic<span className="text-brand-500">Proof</span>
      </span>
    </span>
  )
}

/** The frame around every page: header + navigation, then the current page in <Outlet />. */
export function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  // Phones: the links live in a menu that opens from the ☰ button
  const [menuOpen, setMenuOpen] = useState(false)
  const close = () => setMenuOpen(false)
  const isStaff = user?.role === 'authority' || user?.role === 'admin'

  function handleLogout() {
    close()
    logout()
    navigate('/')
  }

  // The same links are used in the desktop bar and the phone menu
  const links = (
    <>
      <NavLink to="/" end className={navClass} onClick={close}>Issues</NavLink>
      <NavLink to="/map" className={navClass} onClick={close}>Map</NavLink>
      <NavLink to="/analytics" className={navClass} onClick={close}>Analytics</NavLink>
      {isStaff && <NavLink to="/dashboard" className={navClass} onClick={close}>Dashboard</NavLink>}
    </>
  )
  const account = user ? (
    <>
      <span className="flex items-center gap-2 px-3 py-2 text-sm md:px-1 md:py-0">
        {/* Avatar: the first letter of the name */}
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700" aria-hidden>
          {(user.first_name || user.username).charAt(0).toUpperCase()}
        </span>
        <span className="leading-tight">
          <span className="block font-semibold text-slate-800">{user.first_name || user.username}</span>
          <span className="block text-xs text-slate-500">{ROLE_LABELS[user.role]}</span>
        </span>
      </span>
      <button onClick={handleLogout} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-100" title="Log out">
        <LogOut className="h-4 w-4" aria-hidden /> <span className="md:sr-only">Log out</span>
      </button>
    </>
  ) : (
    <>
      <NavLink to="/login" className={navClass} onClick={close}>Log in</NavLink>
      <NavLink to="/register" onClick={close}
        className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 transition ring-inset hover:bg-brand-50">
        Sign up
      </NavLink>
    </>
  )

  return (
    <div className="flex min-h-screen flex-col">
      {/* sticky: stays at the top while scrolling; z-[1100] keeps it above Leaflet maps (their controls use 1000) */}
      <header className="sticky top-0 z-[1100] border-b border-slate-200/80 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" onClick={close} aria-label="CivicProof home">
            <Logo />
          </Link>

          {/* Desktop (md = 768px and wider): everything in one row */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links}
            {/* Logged-out visitors are sent to log in first, then come back here */}
            <Link to="/report" className="ml-2 flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-900/20 transition hover:bg-brand-700">
              <PlusCircle className="h-4 w-4" aria-hidden /> Report issue
            </Link>
            <div className="ml-2 flex items-center gap-1 border-l border-slate-200 pl-3">{account}</div>
          </nav>

          {/* Phones: the main action stays visible, the rest goes in the menu */}
          <div className="flex items-center gap-2 md:hidden">
            <Link to="/report" onClick={close} className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white shadow-sm">
              <PlusCircle className="h-4 w-4" aria-hidden /> Report
            </Link>
            <button type="button" onClick={() => setMenuOpen((o) => !o)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-expanded={menuOpen} aria-controls="mobile-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
              {menuOpen ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="mobile-menu" className="flex flex-col gap-1 border-t border-slate-100 px-4 py-3 md:hidden" aria-label="Main">
            {links}
            <div className="mt-2 flex flex-col gap-1 border-t border-slate-100 pt-2">{account}</div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}

function Footer() {
  const link = 'text-sm text-brand-100/80 transition hover:text-white'
  return (
    <footer className="mt-16 text-white">
      {/* The Himalaya rises out of the footer */}
      <Ridge className="block h-14 w-full sm:h-20" back="text-brand-200/70" snow="text-white" mid="text-brand-700/80" front="text-brand-950" />
      <div className="relative isolate overflow-hidden bg-brand-950">
      <Contours className="text-white/[0.04]" />
      <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="space-y-3">
          <span className="flex items-center gap-2 font-extrabold">
            <ShieldCheck className="h-5 w-5 text-brand-300" aria-hidden /> CivicProof
          </span>
          <p className="text-sm text-brand-100/80">
            A public evidence trail for civic issues across Nepal. Officials can claim a fix; citizens decide if it is real.
          </p>
        </div>
        <nav className="space-y-2" aria-label="Footer">
          <p className="text-xs font-semibold tracking-wider text-brand-300 uppercase">Explore</p>
          <ul className="space-y-1.5">
            <li><Link to="/" className={link}>All issues</Link></li>
            <li><Link to="/map" className={link}>Issue map</Link></li>
            <li><Link to="/analytics" className={link}>Analytics</Link></li>
            <li><Link to="/report" className={link}>Report an issue</Link></li>
          </ul>
        </nav>
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-brand-300 uppercase">How a case closes</p>
          <p className="text-sm text-brand-100/80">
            Report → official review → work → proof of the fix → <strong className="text-white">citizens verify</strong>.
            Every step is public and time-stamped.
          </p>
        </div>
      </div>
      <p className="relative border-t border-white/10 py-4 text-center text-xs text-brand-100/60">
        Built for Nepal · Map data © OpenStreetMap contributors · Demo photos from Wikimedia Commons
      </p>
      </div>
    </footer>
  )
}
