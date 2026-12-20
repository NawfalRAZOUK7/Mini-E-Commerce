import { api } from './http'
import type { Order } from './types'

export interface OrderItemInput {
  productId: number
  quantity: number
}

/**
 * POST /api/orders (customers only): the server reads the prices and checks the stock
 * in one transaction, and splits the cart into one order per association.
 * 404 when a product is no longer sold, 409 when the stock is too low (nothing is ordered).
 */
export function placeOrder(items: OrderItemInput[]): Promise<Order[]> {
  return api.post<Order[]>('/orders', { items })
}

/** GET /api/orders/me: the orders of the logged-in customer, newest first. */
export function fetchMyOrders(): Promise<Order[]> {
  return api.get<Order[]>('/orders/me')
}
