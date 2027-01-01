import { useHotkey } from '@tanstack/react-hotkeys'
import { useEffect, useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

export const THEME_KEYS = 'D' as const

const STORAGE_KEY = 'theme'

/** The theme on screen. `<html class="dark">` is the one source of truth. */
export const currentTheme = (): Theme =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light'

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['class'] })
  return () => observer.disconnect()
}

function themeWasChosen(): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'dark' || stored === 'light'
  } catch {
    return false
  }
}

function applyTheme(next: Theme): void {
  document.documentElement.classList.toggle('dark', next === 'dark')
  document.documentElement.style.colorScheme = next
}

export function toggleTheme(): void {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
  applyTheme(next)
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {}
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'light' as const)
  return { theme, toggleTheme }
}

/** Keeps to the system's theme until one is chosen, and listens for the theme hotkey. */
export function ThemeKeeper() {
  useHotkey(
    { key: THEME_KEYS, shift: false, ctrl: false, alt: false, meta: false },
    (event) => {
      if (event.repeat || event.isComposing) return
      toggleTheme()
    },
    {
      meta: {
        name: 'Toggle theme',
        description: 'Switch between light and dark appearance',
      },
    },
  )

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const follow = () => {
      if (!themeWasChosen()) {
        applyTheme(system.matches ? 'dark' : 'light')
      }
    }
    system.addEventListener('change', follow)
    return () => {
      system.removeEventListener('change', follow)
    }
  }, [])

  return null
}

/** Inline script run before paint to set the theme class and avoid a flash. */
export const themeScript = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);var e=document.documentElement;e.classList.toggle('dark',d);e.style.colorScheme=d?'dark':'light'}catch(_){}})()`
