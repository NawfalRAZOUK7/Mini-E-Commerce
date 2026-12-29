import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import {
  addFavorite,
  addStockAlert,
  fetchFavorites,
  fetchStockAlerts,
  removeFavorite,
  removeStockAlert,
} from '@/api/favorites'
import { useAuthStore } from './auth'

/**
 * #88 favorites and #125 back-in-stock alerts of the customer, by product id.
 * Loaded once per session, on the first page that needs them; changed at once
 * on screen, and put back if the API refuses.
 */
export const useFavoritesStore = defineStore('favorites', () => {
  const auth = useAuthStore()
  const favorites = ref(new Set<number>())
  const alerts = ref(new Set<number>())
  let loading: Promise<void> | null = null

  /** Only customers order, so only they keep favorites and alerts. */
  const isCustomer = computed(() => auth.isAuthenticated && !auth.isAdmin && !auth.isManager)

  // Another account, or none: forget everything
  watch(
    () => auth.token,
    () => {
      favorites.value = new Set()
      alerts.value = new Set()
      loading = null
    },
  )

  function ensureLoaded(): Promise<void> {
    if (!isCustomer.value) return Promise.resolve()
    loading ??= Promise.all([fetchFavorites(), fetchStockAlerts()])
      .then(([products, ids]) => {
        favorites.value = new Set(products.map((p) => p.id))
        alerts.value = new Set(ids)
      })
      .catch(() => {
        // Without them the shop still works; the next page tries again
        loading = null
      })
    return loading
  }

  /** Adds or removes, at once on screen; put back and rethrown if the API refuses. */
  async function flip(
    set: typeof favorites,
    id: number,
    add: (id: number) => Promise<void>,
    remove: (id: number) => Promise<void>,
  ): Promise<void> {
    // A click during the first load must not be undone by its answer
    await ensureLoaded()
    const had = set.value.has(id)
    const next = new Set(set.value)
    if (had) next.delete(id)
    else next.add(id)
    set.value = next
    try {
      await (had ? remove(id) : add(id))
    } catch (error) {
      const back = new Set(set.value)
      if (had) back.add(id)
      else back.delete(id)
      set.value = back
      throw error
    }
  }

  return {
    isCustomer,
    ensureLoaded,
    isFavorite: (id: number) => favorites.value.has(id),
    isAlerted: (id: number) => alerts.value.has(id),
    toggleFavorite: (id: number) => flip(favorites, id, addFavorite, removeFavorite),
    toggleAlert: (id: number) => flip(alerts, id, addStockAlert, removeStockAlert),
  }
})
