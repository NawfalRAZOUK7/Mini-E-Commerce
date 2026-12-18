import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

import type { User, UserRole } from '@/api/types'

declare module 'vue-router' {
  interface RouteMeta {
    /** Only for logged-in users; others are sent to the login page. */
    requiresAuth?: boolean
    /** Only for these roles (implies requiresAuth). */
    roles?: UserRole[]
    /** Only for visitors (login, register): logged-in users go to the catalog. */
    guestOnly?: boolean
    /** The page draws its own full-width sections instead of the centred container. */
    fullBleed?: boolean
  }
}

export interface SessionState {
  isAuthenticated: boolean
  user: User | null
}

/**
 * Decides whether a page can be opened. Returns true, or where to go instead.
 * Comfort only: the API checks the token and the role on every request anyway.
 */
export function checkAccess(
  to: Pick<RouteLocationNormalized, 'meta' | 'fullPath'>,
  session: SessionState,
): true | RouteLocationRaw {
  const { requiresAuth, roles, guestOnly } = to.meta

  if (guestOnly && session.isAuthenticated) {
    return { name: 'catalog' }
  }
  if ((requiresAuth || roles) && !session.isAuthenticated) {
    // Come back to the requested page after logging in
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (roles && (!session.user || !roles.includes(session.user.role))) {
    return { name: 'catalog' }
  }
  return true
}
