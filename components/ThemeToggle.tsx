'use client'

import { useEffect, useState } from 'react'
import styles from './ThemeToggle.module.css'

type Theme = 'light' | 'dark'

// Light / dark switch. The choice is stored per browser; without one the page follows the system
// (THEME_SCRIPT in layout.tsx sets data-theme before the first paint, so nothing flashes).
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null)

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
  }, [])

  const toggle = () => {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('dt:theme', next) } catch {}
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', next === 'light' ? '#eef0ee' : '#070808')
    setTheme(next)
  }

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggle}
      aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
      title={theme === 'light' ? 'Dark mode' : 'Light mode'}
    >
      <span className={styles.icon} data-theme={theme ?? 'dark'} aria-hidden="true" />
    </button>
  )
}
