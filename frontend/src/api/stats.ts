import { api } from './http'
import type { OrderStatus } from './types'

/** The periods of the dashboards, in days (#84, #92). */
export const STATS_PERIODS = [7, 30, 90, 365] as const
export type StatsPeriod = (typeof STATS_PERIODS)[number]

export interface DailyStats {
  /** YYYY-MM-DD (UTC) */
  date: string
  orders: number
  revenue: number
}

export interface Stats {
  period: { days: number; from: string; to: string }
  revenue: number
  orders: number
  averageBasket: number
  customers: number
  byStatus: Record<OrderStatus, number>
  daily: DailyStats[]
  topProducts: { productId: number; name: string; quantity: number; revenue: number }[]
  lowStock: number
  /** Admin only (#92). */
  associations?: { id: number; name: string; slug: string; orders: number; revenue: number }[]
}

/** GET /api/stats: every association for an admin, their own for a manager. */
export function fetchStats(days: StatsPeriod): Promise<Stats> {
  return api.get<Stats>(`/stats?days=${days}`)
}
