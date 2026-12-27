import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { requestPasswordReset, resetPassword } from '@/api/account'
import { ApiError } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import ResetPasswordView from '../ResetPasswordView.vue'

vi.mock('@/api/account', () => ({
  requestPasswordReset: vi.fn<typeof requestPasswordReset>(),
  resetPassword: vi.fn<typeof resetPassword>(),
}))

const Empty = { render: () => null }

async function mountView(path: string) {
  vi.stubGlobal('localStorage', memoryStorage())
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: Empty },
      { path: '/forgot-password', name: 'forgot-password', component: Empty },
      { path: '/reset-password', name: 'reset-password', component: Empty },
    ],
  })
  await router.push(path)
  const wrapper = mount(ResetPasswordView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return { wrapper, router, auth: useAuthStore() }
}

async function choose(
  wrapper: Awaited<ReturnType<typeof mountView>>['wrapper'],
  password: string,
  confirm = password,
) {
  await wrapper.get('input[name="newPassword"]').setValue(password)
  await wrapper.get('input[name="confirmPassword"]').setValue(confirm)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('ResetPasswordView (#113)', () => {
  beforeEach(() => {
    vi.mocked(resetPassword).mockReset()
  })

  it('reads the secret after "#", then takes it out of the address', async () => {
    const { router } = await mountView('/reset-password#token=abc-123')
    expect(router.currentRoute.value.hash).toBe('')
  })

  it('sets the new password, logs out and says so on the login page', async () => {
    vi.mocked(resetPassword).mockResolvedValue()
    const { wrapper, router, auth } = await mountView('/reset-password#token=abc-123')
    auth.token = 'a-session-of-this-browser'

    await choose(wrapper, 'a-new-password')

    expect(resetPassword).toHaveBeenCalledWith('abc-123', 'a-new-password')
    expect(auth.token).toBeNull()
    expect(router.currentRoute.value.fullPath).toBe('/login?reset=1')
  })

  it.each([
    ['short', 'short', 'au moins 8 caractères'],
    ['x'.repeat(73), 'x'.repeat(73), 'au plus 72 caractères'],
    ['a-new-password', 'another-one', 'sont différents'],
  ])('checks the form before calling the API (%#)', async (password, confirm, message) => {
    const { wrapper } = await mountView('/reset-password#token=abc-123')

    await choose(wrapper, password, confirm)

    expect(resetPassword).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain(message)
  })

  it('offers a new link when this one no longer works (400)', async () => {
    vi.mocked(resetPassword).mockRejectedValue(new ApiError(400, 'expired'))
    const { wrapper } = await mountView('/reset-password#token=abc-123')

    await choose(wrapper, 'a-new-password')

    expect(wrapper.get('h1').text()).toBe('Lien expiré.')
    expect(wrapper.get('a').attributes('href')).toBe('/forgot-password')
  })

  it('says the link is broken when it has no secret', async () => {
    const { wrapper } = await mountView('/reset-password')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.get('h1').text()).toBe('Lien expiré.')
  })

  it('explains another error and keeps the form', async () => {
    vi.mocked(resetPassword).mockRejectedValue(new ApiError(429, 'slow down'))
    const { wrapper } = await mountView('/reset-password#token=abc-123')

    await choose(wrapper, 'a-new-password')

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Trop de tentatives. Réessaie dans une minute.',
    )
    expect(wrapper.find('form').exists()).toBe(true)
  })
})
