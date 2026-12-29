import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { fetchFavorites, fetchStockAlerts, removeFavorite } from '@/api/favorites'
import { ApiError } from '@/api/http'
import type { Product } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import FavoritesView from '../FavoritesView.vue'

vi.mock('@/api/favorites', () => ({
  fetchFavorites: vi.fn<typeof fetchFavorites>(),
  fetchStockAlerts: vi.fn<typeof fetchStockAlerts>(),
  removeFavorite: vi.fn<typeof removeFavorite>(),
  addFavorite: vi.fn<() => Promise<void>>(),
  addStockAlert: vi.fn<() => Promise<void>>(),
  removeStockAlert: vi.fn<() => Promise<void>>(),
}))

const mug: Product = {
  id: 3,
  name: 'Mug UPPA',
  description: null,
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}

const Empty = { render: () => null }

async function mountView() {
  vi.stubGlobal('localStorage', memoryStorage())
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.token = 'token'
  auth.user = { id: 7, email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'CUSTOMER' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'catalog', component: Empty },
      { path: '/products/:id', name: 'product', component: Empty },
    ],
  })
  const wrapper = mount(FavoritesView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return wrapper
}

describe('FavoritesView (#88)', () => {
  beforeEach(() => {
    vi.mocked(fetchFavorites).mockReset().mockResolvedValue([mug])
    vi.mocked(fetchStockAlerts).mockReset().mockResolvedValue([])
    vi.mocked(removeFavorite).mockReset().mockResolvedValue()
  })

  it('shows my favorites, and takes one off with its heart', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('Mug UPPA')

    await wrapper.get('button[aria-pressed="true"]').trigger('click')
    await flushPromises()

    expect(removeFavorite).toHaveBeenCalledWith(3)
    expect(wrapper.text()).toContain('Aucun favori pour l’instant')
  })

  it('says so when there is none', async () => {
    vi.mocked(fetchFavorites).mockResolvedValue([])
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('Aucun favori pour l’instant')
  })

  it('offers to try again when the API fails', async () => {
    vi.mocked(fetchFavorites).mockRejectedValueOnce(new ApiError(500, 'boom'))
    const wrapper = await mountView()
    expect(wrapper.get('[role="alert"]').text()).toContain('n’ont pas pu être chargés')
  })
})
