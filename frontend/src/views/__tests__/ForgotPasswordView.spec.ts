import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { requestPasswordReset, resetPassword } from '@/api/account'
import { ApiError } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import ForgotPasswordView from '../ForgotPasswordView.vue'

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
  const wrapper = mount(ForgotPasswordView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return { wrapper, router, auth: useAuthStore() }
}

async function ask(wrapper: Awaited<ReturnType<typeof mountView>>['wrapper'], email: string) {
  await wrapper.get('input[name="email"]').setValue(email)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('ForgotPasswordView (#113)', () => {
  beforeEach(() => {
    vi.mocked(requestPasswordReset).mockReset()
  })

  it('asks for a link and says the same whatever the email', async () => {
    vi.mocked(requestPasswordReset).mockResolvedValue()
    const { wrapper } = await mountView('/forgot-password')

    await ask(wrapper, ' alice@example.com ')

    expect(requestPasswordReset).toHaveBeenCalledWith('alice@example.com')
    expect(wrapper.get('[role="status"]').text()).toContain(
      'Si un compte utilise alice@example.com',
    )
    expect(wrapper.find('input[name="email"]').exists()).toBe(false)
  })

  it.each([
    [400, 'Cet email n’est pas valide.'],
    [429, 'Trop de tentatives. Réessaie dans une minute.'],
    [500, 'L’envoi a échoué. Réessaie.'],
  ])('explains an error %i of the API', async (status, message) => {
    vi.mocked(requestPasswordReset).mockRejectedValue(new ApiError(status, 'error'))
    const { wrapper } = await mountView('/forgot-password')

    await ask(wrapper, 'alice@example.com')

    expect(wrapper.get('[role="alert"]').text()).toBe(message)
  })

  it('keeps the button disabled while the email is empty', async () => {
    const { wrapper } = await mountView('/forgot-password')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })
})
