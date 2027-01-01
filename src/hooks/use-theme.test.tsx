// @vitest-environment jsdom
import { HotkeyManager } from '@tanstack/react-hotkeys'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

import { SiteHeader } from '@/components/site-header'
import { THEME_KEYS, ThemeKeeper, useTheme } from '@/hooks/use-theme'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement | null = null
let root: Root | null = null
let mediaMatches = false
let mediaChangeListeners = new Set<() => void>()

function mount(element: ReactNode) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root?.render(element)
  })
  return container
}

function press(target: EventTarget, init: KeyboardEventInit & { key: string }) {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    )
  })
}

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve()
  })
}

function ThemeConsumer() {
  const { theme } = useTheme()
  return <span data-testid="theme">{theme}</span>
}

beforeEach(() => {
  mediaMatches = false
  mediaChangeListeners = new Set()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn(() => ({
      get matches() {
        return mediaMatches
      },
      addEventListener: (_type: string, listener: () => void) => {
        mediaChangeListeners.add(listener)
      },
      removeEventListener: (_type: string, listener: () => void) => {
        mediaChangeListeners.delete(listener)
      },
    })),
  })
})

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount()
    })
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
  HotkeyManager.resetInstance()
  document.documentElement.className = ''
  document.documentElement.style.colorScheme = ''
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('ThemeKeeper and useTheme', () => {
  test('exposes D as the theme shortcut', () => {
    expect(THEME_KEYS).toBe('D')
  })

  test('toggles between light and dark on bare d, updates colorScheme, persists to localStorage, and updates useTheme consumers', async () => {
    const el = mount(
      <>
        <ThemeKeeper />
        <ThemeConsumer />
      </>,
    )

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(el.querySelector('[data-testid="theme"]')?.textContent).toBe('light')

    press(document.body, { key: 'd' })
    await flushMicrotasks()

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(el.querySelector('[data-testid="theme"]')?.textContent).toBe('dark')

    press(document.body, { key: 'd' })
    await flushMicrotasks()

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(localStorage.getItem('theme')).toBe('light')
    expect(el.querySelector('[data-testid="theme"]')?.textContent).toBe('light')
  })

  test('ignores D when any modifier key is held', () => {
    mount(<ThemeKeeper />)

    for (const modifiers of [
      { shiftKey: true },
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { altKey: true, shiftKey: true },
    ]) {
      press(document.body, { key: 'D', ...modifiers })
    }

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  test('ignores repeated d keydown events and IME composition', () => {
    mount(<ThemeKeeper />)

    press(document.body, { key: 'd', repeat: true })
    press(document.body, { key: 'd', isComposing: true })

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  test('ignores d while focused inside an input, textarea, select, or contenteditable element', () => {
    const el = mount(
      <>
        <ThemeKeeper />
        <input aria-label="Search" />
        <textarea aria-label="Notes" />
        <select aria-label="Sort">
          <option value="a">A</option>
        </select>
        <div aria-label="Editor" contentEditable tabIndex={0} />
      </>,
    )

    const input = el.querySelector('input')!
    input.focus()
    press(input, { key: 'd' })

    const textarea = el.querySelector('textarea')!
    textarea.focus()
    press(textarea, { key: 'd' })

    const select = el.querySelector('select')!
    select.focus()
    press(select, { key: 'd' })

    const editable = el.querySelector<HTMLElement>('[contenteditable]')!
    Object.defineProperty(editable, 'isContentEditable', { configurable: true, value: true })
    editable.focus()
    press(editable, { key: 'd' })

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  test('unregisters the hotkey when ThemeKeeper unmounts', () => {
    mount(<ThemeKeeper />)

    act(() => {
      root?.unmount()
    })
    root = null

    press(document.body, { key: 'd' })

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  test('follows system theme changes only until a theme is stored in localStorage', () => {
    mount(<ThemeKeeper />)

    act(() => {
      mediaMatches = true
      for (const listener of mediaChangeListeners) listener()
    })
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')

    localStorage.setItem('theme', 'dark')
    act(() => {
      mediaMatches = false
      for (const listener of mediaChangeListeners) listener()
    })
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  test('keeps SiteHeader toggle button state and shortcut attributes in sync with hotkey and click', async () => {
    const rootRoute = createRootRoute({
      component: () => (
        <>
          <ThemeKeeper />
          <SiteHeader />
        </>
      ),
    })
    const router = createRouter({
      routeTree: rootRoute,
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    await router.load()

    const el = mount(<RouterProvider router={router} />)
    const button = el.querySelector<HTMLButtonElement>('button[aria-label="Toggle theme"]')

    expect(button).not.toBeNull()
    expect(button?.getAttribute('aria-keyshortcuts')).toBe(THEME_KEYS)
    expect(button?.getAttribute('title')).toBe(`Toggle theme (${THEME_KEYS})`)
    expect(button?.getAttribute('aria-pressed')).toBe('false')
    expect(button?.classList.contains('light')).toBe(true)

    press(document.body, { key: 'd' })
    await flushMicrotasks()

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(button?.getAttribute('aria-pressed')).toBe('true')
    expect(button?.classList.contains('dark')).toBe(true)

    act(() => {
      button?.click()
    })
    await flushMicrotasks()

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(localStorage.getItem('theme')).toBe('light')
    expect(button?.getAttribute('aria-pressed')).toBe('false')
    expect(button?.classList.contains('light')).toBe(true)
  })
})
