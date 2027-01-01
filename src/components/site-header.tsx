import { Link } from '@tanstack/react-router'

import { buttonVariants } from '@/components/ui/button'
import { ToggleTheme } from '@/components/ui/toggle-theme'
import { THEME_KEYS, useTheme } from '@/hooks/use-theme'

export function SiteHeader() {
  const { theme, toggleTheme } = useTheme()

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link to="/" className="font-semibold">
          Lite Starter
        </Link>
        <ToggleTheme
          toggled={theme === 'dark'}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          onClick={toggleTheme}
          title={`Toggle theme (${THEME_KEYS})`}
          aria-label="Toggle theme"
          aria-keyshortcuts={THEME_KEYS}
        />
      </div>
    </header>
  )
}
