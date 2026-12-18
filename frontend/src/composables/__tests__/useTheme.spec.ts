import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { initTheme, useTheme } from '../useTheme'

function mockSystemTheme(dark: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn<typeof window.matchMedia>().mockReturnValue({ matches: dark } as MediaQueryList),
  )
}

describe('useTheme', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    delete document.documentElement.dataset.theme
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('follows the system when nothing was chosen, without forcing it', () => {
    mockSystemTheme(true)

    initTheme()

    expect(useTheme().theme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('applies the saved choice', () => {
    mockSystemTheme(true)
    localStorage.setItem('theme', 'light')

    initTheme()

    expect(useTheme().theme.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('ignores an unknown saved value', () => {
    mockSystemTheme(false)
    localStorage.setItem('theme', 'purple')

    initTheme()

    expect(useTheme().theme.value).toBe('light')
  })

  it('toggles, applies and saves the theme', () => {
    mockSystemTheme(false)
    initTheme()
    const { theme, toggleTheme } = useTheme()

    toggleTheme()

    expect(theme.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('theme')).toBe('dark')

    toggleTheme()
    expect(theme.value).toBe('light')
  })

  it('still switches when the storage is unavailable', () => {
    mockSystemTheme(false)
    vi.stubGlobal('localStorage', undefined)
    initTheme()

    useTheme().toggleTheme()

    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
