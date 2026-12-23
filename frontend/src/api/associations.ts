import { api } from './http'
import type { Association } from './types'

/** GET /api/associations: active associations, sorted by name, with their number of products. */
export function fetchAssociations(): Promise<Association[]> {
  return api.get<Association[]>('/associations')
}

/** GET /api/associations/:slug (#121): 404 when unknown or deactivated. */
export function fetchAssociation(slug: string): Promise<Association> {
  return api.get<Association>(`/associations/${encodeURIComponent(slug)}`)
}
