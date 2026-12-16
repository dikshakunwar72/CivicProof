import { LogOut, Menu, PlusCircle, ShieldCheck, UserCircle, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ROLE_LABELS } from '../lib/labels'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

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
      <span className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 md:px-0 md:py-0">
        <UserCircle className="h-5 w-5 text-slate-400" aria-hidden />
        {user.first_name || user.username}
        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">{ROLE_LABELS[user.role]}</span>
      </span>
      <button onClick={handleLogout} className="flex items-center gap-1 rounded-md px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-100">
        <LogOut className="h-4 w-4" aria-hidden /> Log out
      </button>
    </>
  ) : (
    <>
      <NavLink to="/login" className={navClass} onClick={close}>Log in</NavLink>
      <NavLink to="/register" className={navClass} onClick={close}>Sign up</NavLink>
    </>
  )

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" onClick={close} className="flex items-center gap-2 text-brand-900">
            <ShieldCheck className="h-7 w-7 text-brand-600" aria-hidden />
            <span className="text-lg font-bold tracking-tight">CivicProof</span>
          </Link>

          {/* Desktop (md = 768px and wider): everything in one row */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links}
            {/* Logged-out visitors are sent to log in first, then come back here */}
            <Link to="/report" className="ml-1 flex items-center gap-1 rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              <PlusCircle className="h-4 w-4" aria-hidden /> Report issue
            </Link>
            <div className="ml-2 flex items-center gap-1">{account}</div>
          </nav>

          {/* Phones: the main action stays visible, the rest goes in the menu */}
          <div className="flex items-center gap-2 md:hidden">
            <Link to="/report" onClick={close} className="flex items-center gap-1 rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white">
              <PlusCircle className="h-4 w-4" aria-hidden /> Report
            </Link>
            <button type="button" onClick={() => setMenuOpen((o) => !o)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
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

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        CivicProof: a public evidence trail for civic issues across Nepal
      </footer>
    </div>
  )
}
