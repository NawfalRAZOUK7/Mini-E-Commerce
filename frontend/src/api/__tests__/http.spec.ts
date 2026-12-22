import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, ApiError, configureApi, requestPage } from '../http'

const fetchMock = vi.fn<typeof fetch>()

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Headers of the first fetch call. */
function sentHeaders(): Record<string, string> {
  return fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>
}

describe('api client', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    configureApi({})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('prefixes the path with /api and returns the JSON body', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: 1 }]))

    await expect(api.get('/products')).resolves.toEqual([{ id: 1 }])
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/products')
  })

  it('sends the body as JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 7 }, 201))

    await api.post('/orders', { items: [] })

    const init = fetchMock.mock.calls[0]?.[1]
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe('{"items":[]}')
    expect(sentHeaders()['Content-Type']).toBe('application/json')
  })

  it('adds the bearer token when one is set', async () => {
    configureApi({ getToken: () => 'abc' })
    fetchMock.mockResolvedValue(jsonResponse({}))

    await api.get('/auth/me')

    expect(sentHeaders().Authorization).toBe('Bearer abc')
  })

  it('sends no Authorization header without a token', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]))

    await api.get('/products')

    expect(sentHeaders().Authorization).toBeUndefined()
  })

  it('returns undefined for 204 No Content', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(api.delete('/products/1')).resolves.toBeUndefined()
  })

  it('throws an ApiError with the server messages', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { statusCode: 400, message: ['email must be an email', 'password too short'] },
        400,
      ),
    )

    const error = await api.post('/auth/register', {}).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      message: 'email must be an email password too short',
    })
  })

  it('falls back to the status when the error body is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('Bad Gateway', { status: 502 }))

    await expect(api.get('/products')).rejects.toMatchObject({ status: 502, message: 'Erreur 502' })
  })

  it('throws an ApiError with status 0 when the server is unreachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(api.get('/products')).rejects.toMatchObject({ status: 0 })
  })

  it('reports an expired session when a request with a token gets 401', async () => {
    const onUnauthorized = vi.fn<() => void>()
    configureApi({ getToken: () => 'expired', onUnauthorized })
    fetchMock.mockResolvedValue(jsonResponse({ statusCode: 401, message: 'Unauthorized' }, 401))

    await expect(api.get('/auth/me')).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it('does not report an expired session for a failed login', async () => {
    const onUnauthorized = vi.fn<() => void>()
    configureApi({ onUnauthorized })
    fetchMock.mockResolvedValue(
      jsonResponse({ statusCode: 401, message: 'Invalid email or password' }, 401),
    )

    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
  describe('requestPage (#86)', () => {
    it('returns the page and the total of the X-Total-Count header', async () => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify([{ id: 1 }]), { headers: { 'X-Total-Count': '42' } }),
      )

      await expect(requestPage('/products?page=2')).resolves.toEqual({
        items: [{ id: 1 }],
        total: 42,
      })
    })

    it('counts the items when the header is missing', async () => {
      fetchMock.mockResolvedValue(jsonResponse([{ id: 1 }, { id: 2 }]))

      await expect(requestPage('/products')).resolves.toMatchObject({ total: 2 })
    })
  })
})
