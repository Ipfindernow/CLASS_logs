import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const flip = () => {
    document.documentElement.dataset.theme = dark ? 'light' : 'dark'
    try { localStorage.setItem('theme', dark ? 'light' : 'dark') } catch { /* private mode */ }
    setDark(!dark)
  }
  return (
    <button className="icon-btn" onClick={flip} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}
