import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { ApiError } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import LoginView from '../LoginView.vue'

const Empty = { render: () => null }

async function mountLogin(path = '/login') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'catalog', component: Empty },
      { path: '/login', name: 'login', component: Empty },
      { path: '/register', name: 'register', component: Empty },
      { path: '/forgot-password', name: 'forgot-password', component: Empty },
      { path: '/checkout', name: 'checkout', component: Empty },
    ],
  })
  await router.push(path)
  const wrapper = mount(LoginView, { global: { plugins: [pinia, router] } })
  const auth = useAuthStore()
  return { wrapper, router, auth }
}

async function fillAndSubmit(wrapper: Awaited<ReturnType<typeof mountLogin>>['wrapper']) {
  await wrapper.get('input[name="email"]').setValue(' alice@example.com ')
  await wrapper.get('input[name="password"]').setValue('secret123')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('LoginView', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })

  it('links to the forgotten password page (#113)', async () => {
    const { wrapper } = await mountLogin()
    expect(wrapper.get('a.forgot').attributes('href')).toBe('/forgot-password')
  })

  it('says so after a new password was chosen (#113)', async () => {
    const { wrapper } = await mountLogin('/login?reset=1')
    expect(wrapper.get('[role="status"]').text()).toContain('Ton mot de passe est changé.')
  })

  it('logs in and goes to the catalog', async () => {
    const { wrapper, router, auth } = await mountLogin()
    const login = vi.spyOn(auth, 'login').mockResolvedValue()

    await fillAndSubmit(wrapper)

    expect(login).toHaveBeenCalledWith('alice@example.com', 'secret123')
    expect(router.currentRoute.value.name).toBe('catalog')
  })

  it('goes back to the page that asked for a login', async () => {
    const { wrapper, router, auth } = await mountLogin('/login?redirect=/checkout')
    vi.spyOn(auth, 'login').mockResolvedValue()

    await fillAndSubmit(wrapper)

    expect(router.currentRoute.value.fullPath).toBe('/checkout')
  })

  it('says when the credentials are wrong', async () => {
    const { wrapper, router, auth } = await mountLogin()
    vi.spyOn(auth, 'login').mockRejectedValue(new ApiError(401, 'Invalid email or password'))

    await fillAndSubmit(wrapper)

    expect(wrapper.get('[role="alert"]').text()).toBe('Email ou mot de passe incorrect.')
    expect(router.currentRoute.value.name).toBe('login')
  })

  it('keeps the button disabled until both fields are filled', async () => {
    const { wrapper } = await mountLogin()

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="email"]').setValue('alice@example.com')
    await wrapper.get('input[name="password"]').setValue('secret123')
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
  })
})
