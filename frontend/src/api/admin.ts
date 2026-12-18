import { api } from './http'
import type { AdminOrder, Product, ProductInput } from './types'

/** Admin endpoints: the API answers 403 to anyone else (RolesGuard). */

export function createProduct(input: ProductInput): Promise<Product> {
  return api.post<Product>('/products', input)
}

export function updateProduct(id: number, input: Partial<ProductInput>): Promise<Product> {
  return api.patch<Product>(`/products/${id}`, input)
}

/** Soft delete: the product leaves the catalog, past orders keep it (BR6). */
export function deleteProduct(id: number): Promise<void> {
  return api.delete(`/products/${id}`)
}

/** GET /api/orders: every customer's orders, newest first. */
export function fetchAllOrders(): Promise<AdminOrder[]> {
  return api.get<AdminOrder[]>('/orders')
}
