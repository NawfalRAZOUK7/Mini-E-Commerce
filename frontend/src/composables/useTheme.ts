import { ref } from 'vue'

/**
 * Light / dark theme switch (#90). The choice is stored in the browser and set as
 * data-theme on <html>; main.css reads it. Without a choice, the system setting applies.
 */
export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'theme'

function systemTheme(): Theme {
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage?.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

const theme = ref<Theme>('light')

/** Applies the saved choice (call once, before mounting the app). */
export function initTheme(): void {
  const saved = storedTheme()
  theme.value = saved ?? systemTheme()
  if (saved) document.documentElement.dataset.theme = saved
}

export function useTheme() {
  function setTheme(next: Theme): void {
    theme.value = next
    document.documentElement.dataset.theme = next
    try {
      window.localStorage?.setItem(STORAGE_KEY, next)
    } catch {
      // Private mode or storage disabled: the choice lasts until the page is closed
    }
  }

  function toggleTheme(): void {
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  return { theme, setTheme, toggleTheme }
}
