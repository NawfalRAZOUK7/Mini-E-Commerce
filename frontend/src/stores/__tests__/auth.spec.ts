import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { api } from '@/api/http'
import type { AuthResponse, User } from '@/api/types'
import { useAuthStore } from '../auth'

const STORAGE_KEY = 'mini-ecommerce.session'

const customer: User = {
  id: 1,
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Martin',
  role: 'CUSTOMER',
}
const admin: User = { ...customer, id: 2, email: 'admin@example.com', role: 'ADMIN' }

const fetchMock = vi.fn<typeof fetch>()

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function authResponse(user: User, accessToken = 'token-123'): AuthResponse {
  return { accessToken, user }
}

describe('auth store', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts logged out', () => {
    const auth = useAuthStore()

    expect(auth.isAuthenticated).toBe(false)
    expect(auth.user).toBeNull()
  })

  it('logs in, keeps the session and remembers it', async () => {
    fetchMock.mockResolvedValue(jsonResponse(authResponse(customer)))
    const auth = useAuthStore()

    await auth.login('alice@example.com', 'secret123')

    expect(auth.isAuthenticated).toBe(true)
    expect(auth.isAdmin).toBe(false)
    expect(auth.user?.email).toBe('alice@example.com')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      token: 'token-123',
      user: customer,
    })
  })

  it('sends the token on the next API calls', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(authResponse(customer)))
    fetchMock.mockResolvedValueOnce(jsonResponse([]))
    const auth = useAuthStore()

    await auth.login('alice@example.com', 'secret123')
    await api.get('/orders/me')

    const headers = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer token-123')
  })

  it('stays logged out when the login fails', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ statusCode: 401, message: 'Invalid email or password' }, 401),
    )
    const auth = useAuthStore()

    await expect(auth.login('alice@example.com', 'wrong')).rejects.toMatchObject({ status: 401 })
    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('registers and logs the new user in', async () => {
    fetchMock.mockResolvedValue(jsonResponse(authResponse(customer), 201))
    const auth = useAuthStore()

    await auth.register({
      email: 'alice@example.com',
      password: 'secret123',
      firstName: 'Alice',
      lastName: 'Martin',
    })

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/register')
    expect(auth.isAuthenticated).toBe(true)
  })

  it('restores the session saved before a reload', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'saved', user: admin }))

    const auth = useAuthStore()

    expect(auth.isAuthenticated).toBe(true)
    expect(auth.isAdmin).toBe(true)
  })

  it('ignores a corrupted saved session', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')

    expect(useAuthStore().isAuthenticated).toBe(false)
  })

  it('logs out and forgets the session', async () => {
    fetchMock.mockResolvedValue(jsonResponse(authResponse(customer)))
    const auth = useAuthStore()
    await auth.login('alice@example.com', 'secret123')

    auth.logout()

    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('logs out when the saved token has expired', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'expired', user: customer }))
    fetchMock.mockResolvedValue(jsonResponse({ statusCode: 401, message: 'Unauthorized' }, 401))
    const auth = useAuthStore()

    await expect(auth.refreshUser()).rejects.toMatchObject({ status: 401 })
    expect(auth.isAuthenticated).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('updates the user from /auth/me when the token is valid', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'valid', user: customer }))
    fetchMock.mockResolvedValue(jsonResponse({ ...customer, firstName: 'Alicia' }))
    const auth = useAuthStore()

    await auth.refreshUser()

    expect(auth.user?.firstName).toBe('Alicia')
  })

  it('keeps a new name with the same token (#87)', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'valid', user: customer }))
    const auth = useAuthStore()

    auth.setUser({ ...customer, firstName: 'Léa' })

    expect(auth.token).toBe('valid')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({
      token: 'valid',
      user: { ...customer, firstName: 'Léa' },
    })
  })

  it('ignores a new name when logged out', () => {
    const auth = useAuthStore()
    auth.setUser(customer)
    expect(auth.user).toBeNull()
  })

  it('goes on with the token given after a change of password (#87)', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'old', user: customer }))
    const auth = useAuthStore()

    auth.startSession(authResponse(customer, 'new'))

    expect(auth.token).toBe('new')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).token).toBe('new')
  })
})
