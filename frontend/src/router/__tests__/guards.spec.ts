import { describe, expect, it } from 'vitest'
import type { RouteMeta } from 'vue-router'

import type { User } from '@/api/types'
import { checkAccess, type SessionState } from '../guards'

const customer: User = {
  id: 1,
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Martin',
  role: 'CUSTOMER',
}
const admin: User = { ...customer, id: 2, role: 'ADMIN' }

const visitor: SessionState = { isAuthenticated: false, user: null }
const asCustomer: SessionState = { isAuthenticated: true, user: customer }
const asAdmin: SessionState = { isAuthenticated: true, user: admin }

function route(meta: RouteMeta = {}, fullPath = '/somewhere') {
  return { meta, fullPath }
}

describe('checkAccess', () => {
  it('opens public pages to everyone', () => {
    expect(checkAccess(route(), visitor)).toBe(true)
    expect(checkAccess(route(), asCustomer)).toBe(true)
    expect(checkAccess(route(), asAdmin)).toBe(true)
  })

  it('sends visitors to the login page, then back to the requested page', () => {
    expect(checkAccess(route({ roles: ['CUSTOMER'] }, '/checkout'), visitor)).toEqual({
      name: 'login',
      query: { redirect: '/checkout' },
    })
    expect(checkAccess(route({ requiresAuth: true }, '/orders'), visitor)).toEqual({
      name: 'login',
      query: { redirect: '/orders' },
    })
  })

  it('lets customers into customer pages', () => {
    expect(checkAccess(route({ roles: ['CUSTOMER'] }), asCustomer)).toBe(true)
  })

  it('keeps customers out of admin pages', () => {
    expect(checkAccess(route({ roles: ['ADMIN'] }), asCustomer)).toEqual({ name: 'catalog' })
  })

  it('keeps managers in the manager pages', () => {
    const asManager: SessionState = {
      isAuthenticated: true,
      user: { ...customer, id: 3, role: 'MANAGER', associationId: 1 },
    }
    expect(checkAccess(route({ roles: ['MANAGER'] }), asManager)).toBe(true)
    expect(checkAccess(route({ roles: ['ADMIN'] }), asManager)).toEqual({ name: 'catalog' })
    expect(checkAccess(route({ roles: ['MANAGER'] }), asCustomer)).toEqual({ name: 'catalog' })
  })

  it('lets admins into admin pages', () => {
    expect(checkAccess(route({ roles: ['ADMIN'] }), asAdmin)).toBe(true)
  })

  it('keeps admins out of the checkout (only customers can order)', () => {
    expect(checkAccess(route({ roles: ['CUSTOMER'] }), asAdmin)).toEqual({ name: 'catalog' })
  })

  it('sends logged-in users away from the login and register pages', () => {
    expect(checkAccess(route({ guestOnly: true }), asCustomer)).toEqual({ name: 'catalog' })
    expect(checkAccess(route({ guestOnly: true }), visitor)).toBe(true)
  })
})
