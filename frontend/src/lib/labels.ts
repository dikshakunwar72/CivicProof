import type { Category, Role, Status } from '../types'

export const ROLE_LABELS: Record<Role, string> = {
  citizen: 'Citizen',
  authority: 'Authority',
  admin: 'Admin',
}

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'road', label: 'Road / pothole' },
  { value: 'streetlight', label: 'Streetlight' },
  { value: 'drainage', label: 'Drainage / sewage' },
  { value: 'water', label: 'Water supply' },
  { value: 'waste', label: 'Waste / garbage' },
  { value: 'public_facility', label: 'Public facility' },
  { value: 'other', label: 'Other' },
]

export const STATUSES: { value: Status; label: string }[] = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'awaiting_verification', label: 'Awaiting verification' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'verified', label: 'Verified resolved' },
  { value: 'rejected', label: 'Rejected' },
]

// Tailwind classes per status. Full class names must appear in the code,
// because Tailwind only generates CSS for class names it can find.
export const STATUS_STYLES: Record<Status, string> = {
  submitted: 'bg-slate-100 text-slate-700 ring-slate-300',
  under_review: 'bg-sky-50 text-sky-700 ring-sky-200',
  assigned: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  in_progress: 'bg-amber-50 text-amber-800 ring-amber-200',
  awaiting_verification: 'bg-violet-50 text-violet-700 ring-violet-200',
  disputed: 'bg-red-50 text-red-700 ring-red-200',
  verified: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-zinc-100 text-zinc-500 ring-zinc-300',
}

// Map pin colours per status (hex, because Leaflet draws pins itself, outside Tailwind).
// They match the Tailwind -500/-600 shades used by the status badges.
export const STATUS_COLORS: Record<Status, string> = {
  submitted: '#64748b', // slate
  under_review: '#0ea5e9', // sky
  assigned: '#6366f1', // indigo
  in_progress: '#f59e0b', // amber
  awaiting_verification: '#8b5cf6', // violet
  disputed: '#dc2626', // red
  verified: '#059669', // emerald
  rejected: '#a1a1aa', // zinc
}

// Button text for moving an issue TO each status (authority actions)
export const STATUS_ACTIONS: Partial<Record<Status, { label: string; tone: 'primary' | 'danger' }>> = {
  under_review: { label: 'Start review', tone: 'primary' },
  in_progress: { label: 'Mark work in progress', tone: 'primary' },
  rejected: { label: 'Reject report', tone: 'danger' },
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

/** "just now", "5 min ago", "3 hours ago", "2 days ago"; older dates as a normal date. */
export function timeAgo(iso: string): string {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000
  if (seconds < 60) return 'just now'
  const units: [number, Intl.RelativeTimeFormatUnit][] = [[60, 'minute'], [3600, 'hour'], [86400, 'day']]
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (seconds < 3600) return rtf.format(-Math.round(seconds / units[0][0]), units[0][1])
  if (seconds < 86400) return rtf.format(-Math.round(seconds / units[1][0]), units[1][1])
  if (seconds < 30 * 86400) return rtf.format(-Math.round(seconds / units[2][0]), units[2][1])
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
