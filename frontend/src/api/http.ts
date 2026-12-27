import type { ApiErrorBody } from './types'

/** Every API call goes through the Nginx (Docker) or Vite (dev) proxy on /api. */
const BASE_URL = '/api'

/** An HTTP error from the API. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface ApiOptions {
  /** Returns the current JWT, or null when nobody is logged in. */
  getToken: () => string | null
  /** Called when a request sent with a token gets 401 (expired or invalid token). */
  onUnauthorized: () => void
}

const defaults: ApiOptions = {
  getToken: () => null,
  onUnauthorized: () => {},
}

let options: ApiOptions = { ...defaults }

/** Set by the auth store, so this module does not depend on Pinia. */
export function configureApi(overrides: Partial<ApiOptions>): void {
  options = { ...defaults, ...overrides }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as Partial<ApiErrorBody>
    if (Array.isArray(body.message)) return body.message.join(' ')
    if (body.message) return body.message
  } catch {
    // Not a JSON body: fall back to the status below
  }
  return `Erreur ${response.status}`
}

/** Sends the request with the token; throws ApiError for a network error or a non-2xx answer. */
async function send(
  method: HttpMethod,
  path: string,
  body: unknown,
  accept: string,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: accept }
  const isForm = body instanceof FormData
  // FormData: the browser writes the multipart Content-Type itself (with its boundary)
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  const token = options.getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Le serveur est injoignable. Réessayez dans un instant.')
  }

  // A 401 without a token is a failed login, not an expired session
  if (response.status === 401 && token) options.onUnauthorized()

  if (!response.ok) {
    throw new ApiError(response.status, await readErrorMessage(response))
  }
  return response
}

export async function request<T>(method: HttpMethod, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body, 'application/json')
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** GET of a file (a PDF...): the body as a Blob, with the token like any other call. */
export async function requestFile(path: string, accept: string): Promise<Blob> {
  return (await send('GET', path, undefined, accept)).blob()
}

/** A page of a list, with the number of items in the whole list (X-Total-Count). */
export interface Page<T> {
  items: T[]
  total: number
}

/** GET of a paginated list: the body is the page, the total comes in a header. */
export async function requestPage<T>(path: string): Promise<Page<T>> {
  const response = await send('GET', path, undefined, 'application/json')
  const items = (await response.json()) as T[]
  const total = Number(response.headers.get('X-Total-Count'))
  return { items, total: Number.isFinite(total) && total >= items.length ? total : items.length }
}

/** POST of a multipart form (a file upload), answered with JSON. */
export async function upload<T>(path: string, form: FormData): Promise<T> {
  return (await (await send('POST', path, form, 'application/json')).json()) as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T = void>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T = void>(path: string, body?: unknown) => request<T>('DELETE', path, body),
}
