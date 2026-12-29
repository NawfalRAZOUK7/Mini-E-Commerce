import { api } from './http'
import type { Product } from './types'

/** GET /api/favorites (#88): my favorites still on sale, the last added first. */
export function fetchFavorites(): Promise<Product[]> {
  return api.get<Product[]>('/favorites')
}

/** PUT /api/favorites/:id: adding it twice changes nothing. */
export function addFavorite(productId: number): Promise<void> {
  return api.put(`/favorites/${productId}`)
}

export function removeFavorite(productId: number): Promise<void> {
  return api.delete(`/favorites/${productId}`)
}

/** GET /api/stock-alerts (#125): the products I wait for, by id. */
export function fetchStockAlerts(): Promise<number[]> {
  return api.get<number[]>('/stock-alerts')
}

/** PUT /api/stock-alerts/:id: an email once the product is back (409 if it is in stock). */
export function addStockAlert(productId: number): Promise<void> {
  return api.put(`/stock-alerts/${productId}`)
}

export function removeStockAlert(productId: number): Promise<void> {
  return api.delete(`/stock-alerts/${productId}`)
}
