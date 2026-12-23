import { api, requestPage, type Page } from './http'
import type { Product } from './types'

/** GET /api/products[?association=slug]: active products (of one association), sorted by name. */
export function fetchProducts(association?: string): Promise<Product[]> {
  return api.get<Product[]>(
    association ? `/products?association=${encodeURIComponent(association)}` : '/products',
  )
}

export type CatalogSort = 'name' | 'price_asc' | 'price_desc' | 'newest'

export interface CatalogQuery {
  q?: string
  association?: string
  /** #122: slug of one category. */
  category?: string
  sort?: CatalogSort
  page?: number
  limit?: number
}

/** GET /api/products?q=&association=&category=&sort=&page=&limit= (#86): one page and the total. */
export function fetchCatalog(query: CatalogQuery): Promise<Page<Product>> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const search = params.toString()
  return requestPage<Product>(search ? `/products?${search}` : '/products')
}

/** GET /api/products/:id: 404 when the product does not exist or was removed. */
export function fetchProduct(id: number): Promise<Product> {
  return api.get<Product>(`/products/${id}`)
}
