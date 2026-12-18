import type { LocationQuery, RouteLocationRaw } from 'vue-router'

/**
 * Where to go after logging in: the page the guard saved in ?redirect=,
 * or the catalog. Only paths of this app are followed (no open redirect).
 */
export function redirectAfterLogin(query: LocationQuery): RouteLocationRaw {
  const target = query.redirect
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
    return target
  }
  return { name: 'catalog' }
}
