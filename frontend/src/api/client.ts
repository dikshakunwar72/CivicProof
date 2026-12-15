import axios, { type InternalAxiosRequestConfig } from 'axios'

const baseURL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api'

// One shared Axios instance: every request goes to our Django API.
export const api = axios.create({ baseURL })

// ---------------------------------------------------------------------------
// Token storage
// localStorage keeps you logged in across page reloads. Trade-off: any script
// running on the page could read it, so the frontend must never inject
// untrusted HTML (React escapes text for us by default).
// ---------------------------------------------------------------------------
const ACCESS = 'civicproof.access'
const REFRESH = 'civicproof.refresh'

export const tokens = {
  get access() { return localStorage.getItem(ACCESS) },
  get refresh() { return localStorage.getItem(REFRESH) },
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS, access)
    if (refresh) localStorage.setItem(REFRESH, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS)
    localStorage.removeItem(REFRESH)
  },
}

// The auth context registers what to do when the session can't be saved (log out)
let onSessionExpired: () => void = () => {}
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler
}

// ---------------------------------------------------------------------------
// Interceptor 1 (request): attach "Authorization: Bearer <token>" to every call
// ---------------------------------------------------------------------------
api.interceptors.request.use((config) => {
  if (tokens.access) config.headers.Authorization = `Bearer ${tokens.access}`
  return config
})

// ---------------------------------------------------------------------------
// Interceptor 2 (response): if the access token expired (401), get a new one
// with the refresh token and repeat the original request once.
// ---------------------------------------------------------------------------
let refreshing: Promise<string> | null = null // shared, so 5 parallel 401s cause only 1 refresh

async function refreshAccessToken(): Promise<string> {
  // Plain axios (not `api`) so this call doesn't go through these interceptors
  const { data } = await axios.post<{ access: string }>(`${baseURL}/auth/refresh/`, { refresh: tokens.refresh })
  tokens.set(data.access)
  return data.access
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as InternalAxiosRequestConfig & { _retried?: boolean }
    const isAuthCall = original?.url?.startsWith('/auth/login') || original?.url?.startsWith('/auth/register')

    if (error.response?.status === 401 && tokens.refresh && !original._retried && !isAuthCall) {
      original._retried = true
      try {
        refreshing ??= refreshAccessToken().finally(() => { refreshing = null })
        const newAccess = await refreshing
        original.headers.Authorization = `Bearer ${newAccess}`
        return api(original) // repeat the request that failed
      } catch {
        tokens.clear()
        onSessionExpired()
      }
    }
    return Promise.reject(error)
  },
)

/** Turn an Axios error into a message a person can read. */
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'Cannot reach the server. Is the backend running?'
    const data = error.response.data
    if (typeof data === 'object' && data) {
      if ('detail' in data) return String(data.detail)
      // DRF validation errors look like { field: ["message", ...] }
      return Object.entries(data)
        .map(([field, msgs]) => `${field.replace('_', ' ')}: ${([] as unknown[]).concat(msgs).join(' ')}`)
        .join('\n')
    }
  }
  return 'Something went wrong. Please try again.'
}
