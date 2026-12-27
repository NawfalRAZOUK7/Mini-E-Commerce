import type { OrderStatus } from '../orders/order.entity';

/** One day of the period: the orders placed that day, cancelled ones left out. */
export interface DailyStats {
  /** YYYY-MM-DD (UTC) */
  date: string;
  orders: number;
  revenue: number;
}

export interface TopProduct {
  productId: number;
  name: string;
  quantity: number;
  revenue: number;
}

export interface AssociationStats {
  id: number;
  name: string;
  slug: string;
  orders: number;
  revenue: number;
}

/**
 * GET /api/stats (#84 for a manager, #92 for an admin). Every amount and count
 * is about the orders placed in the period; a cancelled order is refunded
 * (BR15), so it counts in `byStatus` only.
 */
export interface StatsResponse {
  period: { days: number; from: string; to: string };
  /** Sum of the orders that were not cancelled. */
  revenue: number;
  /** Orders that were not cancelled. */
  orders: number;
  /** revenue / orders, 0 without orders. */
  averageBasket: number;
  /** Distinct customers of those orders. */
  customers: number;
  byStatus: Record<OrderStatus, number>;
  daily: DailyStats[];
  /** The 5 products sold the most, by quantity. */
  topProducts: TopProduct[];
  /** Products on sale with 5 or fewer left, now (not in the period). */
  lowStock: number;
  /** Admin only: every association, the best first. */
  associations?: AssociationStats[];
}
