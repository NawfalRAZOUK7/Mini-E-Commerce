import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { ApiError } from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import RegisterView from '../RegisterView.vue'

const Empty = { render: () => null }

async function mountRegister(path = '/register') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'catalog', component: Empty },
      { path: '/login', name: 'login', component: Empty },
      { path: '/register', name: 'register', component: Empty },
      { path: '/checkout', name: 'checkout', component: Empty },
    ],
  })
  await router.push(path)
  const wrapper = mount(RegisterView, { global: { plugins: [pinia, router] } })
  const auth = useAuthStore()
  return { wrapper, router, auth }
}

const valid = {
  firstName: ' Alice ',
  lastName: 'Martin',
  email: 'alice@example.com',
  password: 'secret123',
  confirm: 'secret123',
}

async function fillAndSubmit(wrapper: VueWrapper, values: Partial<typeof valid> = {}) {
  for (const [name, value] of Object.entries({ ...valid, ...values })) {
    await wrapper.get(`input[name="${name}"]`).setValue(value)
  }
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('RegisterView', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })

  it('creates the account with trimmed names, then goes back to the saved page', async () => {
    const { wrapper, router, auth } = await mountRegister('/register?redirect=/checkout')
    const register = vi.spyOn(auth, 'register').mockResolvedValue()

    await fillAndSubmit(wrapper)

    expect(register).toHaveBeenCalledWith({
      firstName: 'Alice',
      lastName: 'Martin',
      email: 'alice@example.com',
      password: 'secret123',
    })
    expect(router.currentRoute.value.fullPath).toBe('/checkout')
  })

  it.each([
    [{ firstName: '  ' }, 'Le prénom et le nom sont requis.'],
    [{ email: 'alice' }, 'Adresse email invalide.'],
    [{ password: 'short', confirm: 'short' }, 'au moins 8 caractères'],
    [{ confirm: 'different1' }, 'Les mots de passe ne correspondent pas.'],
  ])('checks the form before calling the API (%o)', async (values, message) => {
    const { wrapper, auth } = await mountRegister()
    const register = vi.spyOn(auth, 'register').mockResolvedValue()

    await fillAndSubmit(wrapper, values)

    expect(wrapper.get('[role="alert"]').text()).toContain(message)
    expect(register).not.toHaveBeenCalled()
  })

  it('says when the email is already used', async () => {
    const { wrapper, auth } = await mountRegister()
    vi.spyOn(auth, 'register').mockRejectedValue(new ApiError(409, 'Email already registered'))

    await fillAndSubmit(wrapper)

    expect(wrapper.get('[role="alert"]').text()).toBe('Un compte existe déjà avec cet email.')
  })
})
