import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../api/client'
import { useI18n } from '../i18n'

type Result<T> = { key: string; data?: T; error?: string }

/**
 * Load data from the API and track loading / error / data.
 *
 * `key` identifies the request (e.g. the filters as text). When the key changes,
 * the data is fetched again. `loading` is *derived*: we're loading whenever the
 * stored result belongs to a different key than the current one.
 */
export function useApi<T>(key: string, fetcher: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const fullKey = `${key}#${attempt}`

  useEffect(() => {
    let cancelled = false // ignore a slow old response that arrives after a newer request
    fetcher()
      .then((data) => !cancelled && setResult({ key: fullKey, data }))
      .catch((err) => !cancelled && setResult({ key: fullKey, error: errorMessage(err) }))
    return () => {
      cancelled = true
    }
    // fetcher is recreated every render; the key captures everything it depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey])

  const current = result?.key === fullKey ? result : null
  const reload = useCallback(() => setAttempt((a) => a + 1), [])
  // Replace the data directly, e.g. with the updated issue an action returned (no extra request)
  const mutate = useCallback((data: T) => setResult({ key: fullKey, data }), [fullKey])
  return { data: current?.data, error: current?.error, loading: current === null, reload, mutate }
}

/** Returns `value`, but only after it has stopped changing for `delay` ms (for search boxes). */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** Sets the browser tab title for the current page, e.g. "Issue map · CivicProof". */
export function usePageTitle(title?: string) {
  const { t } = useI18n()
  const fallback = t('title.default')
  useEffect(() => {
    // Changing something outside React (the document) is exactly what useEffect is for
    document.title = title ? `${title} · CivicProof` : fallback
  }, [title, fallback])
}
