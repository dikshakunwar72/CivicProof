import axios from 'axios'

// One shared Axios instance: every request goes to our Django API.
// import.meta.env.VITE_API_URL comes from frontend/.env.local
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api',
})

/** Turn an Axios error into a message a person can read. */
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'Cannot reach the server. Is the backend running?'
    const data = error.response.data
    if (typeof data === 'object' && data) {
      if ('detail' in data) return String(data.detail)
      // DRF validation errors look like { field: ["message", ...] }
      return Object.entries(data)
        .map(([field, msgs]) => `${field}: ${([] as unknown[]).concat(msgs).join(' ')}`)
        .join('\n')
    }
  }
  return 'Something went wrong. Please try again.'
}
