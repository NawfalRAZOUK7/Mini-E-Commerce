import type { OrderStatus } from '@/api/types'

/** Labels shown to everyone (BR14). */
export const STATUS_LABELS: Record<OrderStatus, string> = {
  CONFIRMED: 'Confirmée',
  READY: 'Prête',
  PICKED_UP: 'Retirée',
  CANCELLED: 'Annulée',
}

/** The step the association does next, and its button text; null when the order is closed. */
export function nextStaffStep(
  status: OrderStatus,
): { status: 'READY' | 'PICKED_UP'; label: string } | null {
  if (status === 'CONFIRMED') return { status: 'READY', label: 'Marquer prête' }
  if (status === 'READY') return { status: 'PICKED_UP', label: 'Marquer retirée' }
  return null
}
