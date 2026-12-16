import { useSyncExternalStore } from 'react'

// Light / dark theme. The source of truth is the "dark" class on <html>:
//   - index.html sets it BEFORE the page draws (no white flash), from localStorage or the system setting
//   - Tailwind's dark: variant and the dark palette in index.css both key off that class
//   - useTheme() lets components read it and switch it

export type Theme = 'light' | 'dark'
const STORAGE_KEY = 'civicproof.theme'
const listeners = new Set<() => void>()

const read = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light')

export function setTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme // dark scrollbars and form controls too
  localStorage.setItem(STORAGE_KEY, theme)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read)
  return { theme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}
