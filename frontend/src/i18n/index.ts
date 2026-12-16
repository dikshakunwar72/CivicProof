import { useCallback, useMemo, useSyncExternalStore } from 'react'
import type { Category, Role, Status } from '../types'
import { autoTranslate, getContentVersion, subscribeContent } from './content'
import { en, type MessageKey } from './en'
import { ne } from './ne'

// A tiny translation system, no library needed:
//   - the chosen language lives in a small "store" (a variable + a list of listeners) and in localStorage
//   - useI18n() subscribes a component to it with React's useSyncExternalStore, so every component that
//     shows text re-renders when the language changes
//   - t('key', { n: 3 }) looks the sentence up and fills in {placeholders}

export type Lang = 'en' | 'ne'
export type { MessageKey }

const STORAGE_KEY = 'civicproof.lang'
const DICTIONARIES: Record<Lang, Record<MessageKey, string>> = { en, ne }
// Locale codes for dates and numbers. 'ne-NP' writes Devanagari digits: १२, २०२६ डिसेम्बर १६
const LOCALES: Record<Lang, string> = { en: 'en-GB', ne: 'ne-NP' }

let current: Lang = localStorage.getItem(STORAGE_KEY) === 'ne' ? 'ne' : 'en'
const listeners = new Set<() => void>()

export function getLang(): Lang {
  return current
}

export function setLang(lang: Lang) {
  current = lang
  localStorage.setItem(STORAGE_KEY, lang)
  document.documentElement.lang = lang // screen readers and fonts use this
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

type Vars = Record<string, string | number>

/** Translate outside React components (e.g. in api/client.ts). */
export function translate(key: MessageKey, vars?: Vars, lang: Lang = current): string {
  const text = DICTIONARIES[lang][key] ?? en[key]
  if (!vars) return text
  const numbers = new Intl.NumberFormat(LOCALES[lang])
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name]
    if (value === undefined) return match
    return typeof value === 'number' ? numbers.format(value) : value
  })
}

// Sentences the SERVER writes into the timeline, matched by pattern so the fixed part comes from
// the dictionary. The parts people typed (notes, comments) go through machine translation: fx().
type Fx = (text: string) => string
const NOTE_PATTERNS: [RegExp, (m: RegExpMatchArray, lang: Lang, fx: Fx) => string][] = [
  [/^Issue reported$/, (_, l) => translate('note.issueReported', undefined, l)],
  [/^Completion evidence submitted: ([\s\S]*)$/, (m, l, fx) => translate('note.evidence', { note: fx(m[1]) }, l)],
  [/^Disputed by (\S+): ([\s\S]*)$/, (m, l, fx) => translate('note.disputedBy', { name: m[1], comment: fx(m[2]) }, l)],
  [/^Fix confirmed by the reporter\.\s?([\s\S]*)$/, (m, l, fx) => `${translate('note.confirmedByReporter', undefined, l)} ${fx(m[1])}`.trim()],
  [/^Fix confirmed by citizens\.\s?([\s\S]*)$/, (m, l, fx) => `${translate('note.confirmedByCitizens', undefined, l)} ${fx(m[1])}`.trim()],
  [/^(\S+) confirmed the fix \((\d+) of (\d+) confirmations\)\.\s?([\s\S]*)$/,
    (m, l, fx) => `${translate('note.progress', { name: m[1], n: Number(m[2]), needed: Number(m[3]) }, l)} ${fx(m[4])}`.trim()],
  [/^Assigned to (.+?) \((\S+)\)\.\s?([\s\S]*)$/,
    (m, l, fx) => `${translate('note.assignedPerson', { dept: fx(m[1]), person: m[2] }, l)} ${fx(m[3])}`.trim()],
  [/^Assigned to ([^.]+)\.\s?([\s\S]*)$/, (m, l, fx) => `${translate('note.assigned', { dept: fx(m[1]) }, l)} ${fx(m[2])}`.trim()],
]

// The server's reasons why someone can't confirm/dispute (see backend/issues/workflow.py)
const REASONS: Record<string, MessageKey> = {
  'This case is not waiting for verification.': 'reason.notWaiting',
  'Log in as a citizen to confirm or dispute this fix.': 'reason.login',
  'Officials cannot verify fixes. Only citizens can.': 'reason.official',
  'No completion evidence has been posted yet.': 'reason.noEvidence',
  'You have already responded to this evidence.': 'reason.already',
}

/** Everything a component needs to show text in the chosen language. */
export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getLang)
  // Re-render when machine translations arrive (see content.ts)
  const contentVersion = useSyncExternalStore(subscribeContent, getContentVersion)
  const locale = LOCALES[lang]

  const t = useCallback((key: MessageKey, vars?: Vars) => translate(key, vars, lang), [lang])

  return useMemo(() => ({
    lang,
    locale,
    t,
    setLang,
    toggleLang: () => setLang(lang === 'en' ? 'ne' : 'en'),
    status: (s: Status) => t(`status.${s}`),
    category: (c: Category) => t(`category.${c}`),
    role: (r: Role | string) => (r === 'citizen' || r === 'authority' || r === 'admin' ? t(`role.${r}`) : r),
    /** 1234 → "1,234" in English, "१,२३४" in Nepali */
    num: (n: number) => new Intl.NumberFormat(locale).format(n),
    /** "16 Dec 2026, 09:06" / "२०२६ डिसेम्बर १६, ०९:०६" */
    date: (iso: string) => new Date(iso).toLocaleString(locale, {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }),
    shortDate: (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
    /** "3 days ago" / "३ दिन पहिले"; older than 30 days → a normal date */
    ago: (iso: string) => {
      const seconds = (Date.now() - new Date(iso).getTime()) / 1000
      const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
      if (seconds < 60) return rtf.format(0, 'second')
      if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), 'minute')
      if (seconds < 86400) return rtf.format(-Math.round(seconds / 3600), 'hour')
      if (seconds < 30 * 86400) return rtf.format(-Math.round(seconds / 86400), 'day')
      return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
    },
    /** A timeline note written by the server, in the chosen language */
    note: (text: string) => {
      const fx = (part: string) => autoTranslate(part, lang)
      if (lang === 'en') return fx(text)
      for (const [pattern, render] of NOTE_PATTERNS) {
        const match = text.match(pattern)
        if (match) return render(match, lang, fx)
      }
      return fx(text) // typed by a person: machine-translated
    },
    /** Text a person wrote (title, description, comment), machine-translated into the chosen language */
    auto: (text: string) => autoTranslate(text, lang),
    /** The server's "why you can't answer" message, in the chosen language */
    reason: (text: string) => (REASONS[text] ? t(REASONS[text]) : text),
    // contentVersion: a new object when translations arrive, so components re-render
    contentVersion,
  }), [lang, locale, t, contentVersion])
}
