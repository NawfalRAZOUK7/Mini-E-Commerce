import { api } from './http'
import type { AdminOrder, Order, OrderStatus, Product, ProductInput } from './types'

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

/** GET /api/orders: orders with their customer, newest first (all for an admin). */
export function fetchAllOrders(): Promise<AdminOrder[]> {
  return api.get<AdminOrder[]>('/orders')
}

/** PATCH /api/orders/:id/status: next step of an order (409 if the step is not allowed). */
export function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  return api.patch<Order>(`/orders/${id}/status`, { status })
}
