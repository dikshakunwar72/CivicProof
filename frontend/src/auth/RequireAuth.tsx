import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { ErrorBox, Loading } from '../components/States'
import { useI18n } from '../i18n'
import type { Role } from '../types'
import { useAuth } from './AuthContext'

interface Props {
  children: ReactNode
  /** If given, only these roles may open the page */
  roles?: Role[]
}

/**
 * Wrap a page to require login (and optionally a role).
 * Note: this only hides screens. The REAL protection is the backend's
 * permission checks, because anyone can call the API directly.
 */
export function RequireAuth({ children, roles }: Props) {
  const { user, checking } = useAuth()
  const location = useLocation()
  const { t } = useI18n()

  if (checking) return <Loading text={t('state.checkingSession')} />
  if (!user) {
    // Remember where they wanted to go, so login can send them back there
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (roles && !roles.includes(user.role)) {
    return <ErrorBox message={t('state.noPermission')} />
  }
  return children
}
