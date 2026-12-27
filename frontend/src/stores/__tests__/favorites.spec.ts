import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

import { memoryStorage } from '@/__tests__/memoryStorage'
import {
  addFavorite,
  addStockAlert,
  fetchFavorites,
  fetchStockAlerts,
  removeFavorite,
  removeStockAlert,
} from '@/api/favorites'
import { ApiError } from '@/api/http'
import type { Product, User } from '@/api/types'
import { useAuthStore } from '../auth'
import { useFavoritesStore } from '../favorites'

vi.mock('@/api/favorites', () => ({
  fetchFavorites: vi.fn<typeof fetchFavorites>(),
  fetchStockAlerts: vi.fn<typeof fetchStockAlerts>(),
  addFavorite: vi.fn<typeof addFavorite>(),
  removeFavorite: vi.fn<typeof removeFavorite>(),
  addStockAlert: vi.fn<typeof addStockAlert>(),
  removeStockAlert: vi.fn<typeof removeStockAlert>(),
}))

const alice: User = {
  id: 1,
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Martin',
  role: 'CUSTOMER',
}

function logIn(user: User = alice) {
  const auth = useAuthStore()
  auth.token = 'token'
  auth.user = user
  return useFavoritesStore()
}

describe('favorites store (#88, #125)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    setActivePinia(createPinia())
    vi.mocked(fetchFavorites)
      .mockReset()
      .mockResolvedValue([{ id: 3 } as Product])
    vi.mocked(fetchStockAlerts).mockReset().mockResolvedValue([10])
    vi.mocked(addFavorite).mockReset().mockResolvedValue()
    vi.mocked(removeFavorite).mockReset().mockResolvedValue()
  })

  it('loads the favorites and the alerts once', async () => {
    const favorites = logIn()

    await Promise.all([favorites.ensureLoaded(), favorites.ensureLoaded()])

    expect(fetchFavorites).toHaveBeenCalledTimes(1)
    expect(favorites.isFavorite(3)).toBe(true)
    expect(favorites.isAlerted(10)).toBe(true)
  })

  it('asks nothing for a visitor or the staff', async () => {
    await useFavoritesStore().ensureLoaded()
    await logIn({ ...alice, role: 'MANAGER' }).ensureLoaded()

    expect(fetchFavorites).not.toHaveBeenCalled()
  })

  it('changes a heart at once, and puts it back when the API refuses', async () => {
    const favorites = logIn()
    await favorites.ensureLoaded()

    await favorites.toggleFavorite(5)
    expect(addFavorite).toHaveBeenCalledWith(5)
    expect(favorites.isFavorite(5)).toBe(true)

    vi.mocked(removeFavorite).mockRejectedValue(new ApiError(500, 'boom'))
    await expect(favorites.toggleFavorite(3)).rejects.toBeInstanceOf(ApiError)
    expect(favorites.isFavorite(3)).toBe(true)
  })

  it('forgets everything when the account changes', async () => {
    const favorites = logIn()
    await favorites.ensureLoaded()

    useAuthStore().logout()
    await nextTick()

    expect(favorites.isFavorite(3)).toBe(false)
    expect(favorites.isAlerted(10)).toBe(false)
  })

  it('keeps a click made while the favorites are loading', async () => {
    let answer: (products: Product[]) => void = () => undefined
    vi.mocked(fetchFavorites).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve
      }),
    )
    const favorites = logIn()
    void favorites.ensureLoaded()

    const click = favorites.toggleFavorite(5)
    answer([])
    await click

    expect(favorites.isFavorite(5)).toBe(true)
  })
})
