import type { Lang } from '.'

// Machine translation for text PEOPLE wrote: report titles, descriptions, comments, notes.
// (The interface itself uses the hand-written dictionaries in en.ts / ne.ts.)
//
// How it works:
//   1. A component asks for autoTranslate("Deep pothole…", 'ne').
//   2. If we already have the translation, it is returned right away.
//   3. If not, the ORIGINAL is returned for now, and the text joins a queue. A moment later the
//      whole queue goes to our backend in ONE request (POST /api/translate/), which answers from
//      its database or asks the translation service.
//   4. When the answers arrive, every subscribed component re-renders and shows them.

const baseURL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api'
const BATCH = 60 // the backend accepts at most 60 texts per request

const cache = new Map<string, string>() // "ne|original" → translation
const asked = new Set<string>() // already queued or sent: never ask twice
const queue: Record<Lang, Set<string>> = { en: new Set(), ne: new Set() }
let timer: number | undefined
let version = 0
const listeners = new Set<() => void>()

/** Same rule as the backend: mostly Devanagari letters → Nepali; needs a real word to be worth translating. */
function sourceLanguage(text: string): Lang | null {
  let latin = 0
  let devanagari = 0
  for (const ch of text) {
    const code = ch.codePointAt(0)!
    if (code >= 0x0900 && code <= 0x097f) devanagari += 1 // the Devanagari block of Unicode
    else if (/[A-Za-z]/.test(ch)) latin += 1
  }
  if (devanagari === 0 && !/[a-z]{2,}/.test(text)) return null // numbers, case IDs like CP-00012
  return devanagari > latin ? 'ne' : 'en'
}

export function autoTranslate(text: string, lang: Lang): string {
  if (!text.trim()) return text
  const source = sourceLanguage(text)
  if (!source || source === lang) return text // already in the right language
  const key = `${lang}|${text}`
  const done = cache.get(key)
  if (done !== undefined) return done
  if (!asked.has(key)) {
    asked.add(key)
    queue[lang].add(text)
    // Wait a moment so every text on the page goes out in the same request
    timer ??= window.setTimeout(flush, 30)
  }
  return text
}

async function flush() {
  timer = undefined
  for (const lang of ['en', 'ne'] as const) {
    const texts = [...queue[lang]]
    queue[lang].clear()
    for (let i = 0; i < texts.length; i += BATCH) {
      void send(texts.slice(i, i + BATCH), lang)
    }
  }
}

async function send(texts: string[], lang: Lang) {
  try {
    const response = await fetch(`${baseURL}/translate/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: lang, texts }),
    })
    if (!response.ok) throw new Error(String(response.status))
    const { translations } = (await response.json()) as { translations: Record<string, string> }
    for (const [original, translated] of Object.entries(translations)) cache.set(`${lang}|${original}`, translated)
  } catch {
    // Offline or rate-limited: keep showing the originals, and allow another try later
    for (const text of texts) asked.delete(`${lang}|${text}`)
    return
  }
  version += 1
  listeners.forEach((listener) => listener())
}

export function subscribeContent(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Changes whenever new translations arrive, so components using them re-render. */
export const getContentVersion = () => version
