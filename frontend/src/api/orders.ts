import { api, requestFile } from './http'
import type { Order } from './types'

export interface OrderItemInput {
  productId: number
  quantity: number
}

/**
 * POST /api/orders (customers only): the server reads the prices, checks the stock,
 * charges the payment token and splits the cart into one order per association, in one
 * transaction. 402 payment declined, 404 product no longer sold, 409 stock too low
 * (in every error case nothing is ordered).
 */
export function placeOrder(items: OrderItemInput[], paymentToken: string): Promise<Order[]> {
  return api.post<Order[]>('/orders', { items, paymentToken })
}

/** PATCH /api/orders/:id/cancel: only while the order is CONFIRMED (409 after), stock given back. */
export function cancelOrder(id: number): Promise<Order> {
  return api.patch<Order>(`/orders/${id}/cancel`, {})
}

/** GET /api/orders/me: the orders of the logged-in customer, newest first. */
export function fetchMyOrders(): Promise<Order[]> {
  return api.get<Order[]>('/orders/me')
}

/** GET /api/orders/:id/invoice: the PDF invoice (customer: own orders; staff: their orders). */
export function fetchInvoice(id: number): Promise<Blob> {
  return requestFile(`/orders/${id}/invoice`, 'application/pdf')
}

/** POST /api/orders/pickup (staff, #119): hands over the READY order of this code; 404 if none. */
export function pickUpOrder(code: string): Promise<Order> {
  return api.post<Order>('/orders/pickup', { code })
}
