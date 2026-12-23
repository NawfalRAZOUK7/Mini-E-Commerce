import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { api, configureApi } from '@/api/http'
import type { AuthResponse, User } from '@/api/types'

/** The session survives a page reload in localStorage. */
const STORAGE_KEY = 'mini-ecommerce.session'

interface StoredSession {
  token: string
  user: User
}

export interface RegisterPayload {
  email: string
  password: string
  firstName: string
  lastName: string
}

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredSession) : null
  } catch {
    // Storage disabled or corrupted value: start logged out
    return null
  }
}

function writeSession(session: StoredSession | null): void {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage disabled: the session only lasts until the page is closed
  }
}

export const useAuthStore = defineStore('auth', () => {
  const saved = readSession()
  const token = ref<string | null>(saved?.token ?? null)
  const user = ref<User | null>(saved?.user ?? null)

  const isAuthenticated = computed(() => token.value !== null && user.value !== null)
  const isAdmin = computed(() => user.value?.role === 'ADMIN')
  const isManager = computed(() => user.value?.role === 'MANAGER')

  function startSession(response: AuthResponse): void {
    token.value = response.accessToken
    user.value = response.user
    writeSession({ token: response.accessToken, user: response.user })
  }

  /** #87: my name changed; the token stays the same. */
  function setUser(fresh: User): void {
    if (!token.value) return
    user.value = fresh
    writeSession({ token: token.value, user: fresh })
  }

  function logout(): void {
    token.value = null
    user.value = null
    writeSession(null)
  }

  async function login(email: string, password: string): Promise<void> {
    startSession(await api.post<AuthResponse>('/auth/login', { email, password }))
  }

  async function register(payload: RegisterPayload): Promise<void> {
    startSession(await api.post<AuthResponse>('/auth/register', payload))
  }

  /** Checks a restored session: an expired token gets 401 and logs out (see configureApi). */
  async function refreshUser(): Promise<void> {
    if (!token.value) return
    const fresh = await api.get<User>('/auth/me')
    user.value = fresh
    writeSession({ token: token.value, user: fresh })
  }

  // Every API call reads the token from this store
  configureApi({ getToken: () => token.value, onUnauthorized: logout })

  return {
    token,
    user,
    isAuthenticated,
    isAdmin,
    isManager,
    login,
    register,
    logout,
    refreshUser,
    setUser,
    /** #87: after a change of password, the session goes on with the new token. */
    startSession,
  }
})
