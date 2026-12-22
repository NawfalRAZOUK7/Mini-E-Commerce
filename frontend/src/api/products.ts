import { api } from './http'
import type { Product } from './types'

/** GET /api/products[?association=slug]: active products (of one association), sorted by name. */
export function fetchProducts(association?: string): Promise<Product[]> {
  return api.get<Product[]>(
    association ? `/products?association=${encodeURIComponent(association)}` : '/products',
  )
}

/** GET /api/products/:id: 404 when the product does not exist or was removed. */
export function fetchProduct(id: number): Promise<Product> {
  return api.get<Product>(`/products/${id}`)
}
