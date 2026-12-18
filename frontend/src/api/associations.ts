import { api } from './http'
import type { Association } from './types'

/** GET /api/associations: active associations, sorted by name. */
export function fetchAssociations(): Promise<Association[]> {
  return api.get<Association[]>('/associations')
}
