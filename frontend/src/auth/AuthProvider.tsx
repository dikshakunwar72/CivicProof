import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth'
import { setSessionExpiredHandler, tokens } from '../api/client'
import type { User } from '../types'
import { AuthContext, type AuthState } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // Only "checking" if there's a saved token to check
  const [checking, setChecking] = useState(() => tokens.access !== null)

  const logout = useCallback(() => {
    tokens.clear()
    setUser(null)
  }, [])

  // On page load: if a token was saved earlier, ask the API who it belongs to
  useEffect(() => {
    setSessionExpiredHandler(logout)
    if (!tokens.access) return
    authApi.fetchMe()
      .then(setUser)
      .catch(logout) // token invalid and refresh failed → start logged out
      .finally(() => setChecking(false))
  }, [logout])

  const login = useCallback(async (username: string, password: string) => {
    const { access, refresh } = await authApi.login(username, password)
    tokens.set(access, refresh)
    const me = await authApi.fetchMe()
    setUser(me)
    return me
  }, [])

  const register = useCallback(async (data: authApi.RegisterData) => {
    await authApi.register(data)
    return login(data.username, data.password) // sign in straight after signing up
  }, [login])

  // useMemo: only create a new object when something changed, so consumers don't re-render needlessly
  const value = useMemo<AuthState>(
    () => ({ user, checking, login, register, logout }),
    [user, checking, login, register, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
