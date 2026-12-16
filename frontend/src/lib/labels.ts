import type { Category, Status } from '../types'

// Codes and colours only: the words for each code live in the dictionaries (src/i18n),
// so they can be shown in English or Nepali.

export const CATEGORIES: { value: Category }[] = [
  { value: 'road' },
  { value: 'streetlight' },
  { value: 'drainage' },
  { value: 'water' },
  { value: 'waste' },
  { value: 'public_facility' },
  { value: 'other' },
]

export const STATUSES: { value: Status }[] = [
  { value: 'submitted' },
  { value: 'under_review' },
  { value: 'assigned' },
  { value: 'in_progress' },
  { value: 'awaiting_verification' },
  { value: 'disputed' },
  { value: 'verified' },
  { value: 'rejected' },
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

// Authority action buttons (moving an issue TO a status): their colour. Text: action.* in the dictionaries.
export const STATUS_ACTIONS: Partial<Record<Status, { tone: 'primary' | 'danger' }>> = {
  under_review: { tone: 'primary' },
  in_progress: { tone: 'primary' },
  rejected: { tone: 'danger' },
}
