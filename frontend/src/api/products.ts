import { api } from './http'
import type { Product } from './types'

/** GET /api/products: active products, sorted by name. */
export function fetchProducts(): Promise<Product[]> {
  return api.get<Product[]>('/products')
}

/** GET /api/products/:id: 404 when the product does not exist or was removed. */
export function fetchProduct(id: number): Promise<Product> {
  return api.get<Product>(`/products/${id}`)
}
