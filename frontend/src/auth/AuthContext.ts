import { createContext, use } from 'react'
import type { RegisterData } from '../api/auth'
import type { User } from '../types'

export interface AuthState {
  user: User | null
  /** true while we check a saved token on page load */
  checking: boolean
  login: (username: string, password: string) => Promise<User>
  register: (data: RegisterData) => Promise<User>
  logout: () => void
}

// A context is a value any component below the provider can read,
// without passing it down through props at every level.
export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
