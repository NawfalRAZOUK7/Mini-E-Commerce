import { api } from './http'
import type { Category } from './types'

/** GET /api/categories (#122): every category, in the order of the filters, with its products on sale. */
export function fetchCategories(): Promise<Category[]> {
  return api.get<Category[]>('/categories')
}
