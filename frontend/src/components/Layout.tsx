import { LogOut, PlusCircle, ShieldCheck, UserCircle } from 'lucide-react'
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

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-brand-900">
            <ShieldCheck className="h-7 w-7 text-brand-600" aria-hidden />
            <span className="text-lg font-bold tracking-tight">CivicProof</span>
          </Link>

          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>Issues</NavLink>
            <NavLink to="/map" className={navClass}>Map</NavLink>
            <NavLink to="/analytics" className={navClass}>Analytics</NavLink>
            {(user?.role === 'authority' || user?.role === 'admin') && (
              <NavLink to="/dashboard" className={navClass}>Dashboard</NavLink>
            )}
            {/* Logged-out visitors are sent to log in first, then come back here */}
            <Link to="/report" className="ml-1 flex items-center gap-1 rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              <PlusCircle className="h-4 w-4" aria-hidden /> Report issue
            </Link>
            {user ? (
              <>
                <span className="ml-2 hidden items-center gap-1.5 text-sm text-slate-600 sm:flex">
                  <UserCircle className="h-5 w-5 text-slate-400" aria-hidden />
                  {user.first_name || user.username}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">{ROLE_LABELS[user.role]}</span>
                </span>
                <button onClick={handleLogout} className="ml-1 flex items-center gap-1 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
                  <LogOut className="h-4 w-4" aria-hidden /> Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navClass}>Log in</NavLink>
                <NavLink to="/register" className={navClass}>Sign up</NavLink>
              </>
            )}
          </nav>
        </div>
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
