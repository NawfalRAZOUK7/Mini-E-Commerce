import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import type { User } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import AppHeader from '../AppHeader.vue'

const Empty = { render: () => null }
const ROUTE_NAMES = [
  'catalog',
  'cart',
  'login',
  'register',
  'orders',
  'admin-products',
  'admin-orders',
]

const customer: User = {
  id: 1,
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Martin',
  role: 'CUSTOMER',
}

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: ROUTE_NAMES.map((name) => ({
      path: name === 'catalog' ? '/' : `/${name}`,
      name,
      component: Empty,
    })),
  })
}

async function mountHeader(user: User | null) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  if (user) {
    auth.token = 'token'
    auth.user = user
  }
  const router = makeRouter()
  await router.push('/cart')
  const wrapper = mount(AppHeader, { global: { plugins: [pinia, router] } })
  return { wrapper, router, auth }
}

describe('AppHeader', () => {
  beforeEach(() => {
    // Node 26 hides the jsdom localStorage (see auth.spec.ts); the store does not need it here
    vi.stubGlobal('localStorage', undefined)
  })

  it('offers login and registration to visitors', async () => {
    const { wrapper } = await mountHeader(null)

    expect(wrapper.text()).toContain('Connexion')
    expect(wrapper.text()).toContain('Créer un compte')
    expect(wrapper.text()).toContain('Panier')
    expect(wrapper.text()).not.toContain('Mes commandes')
  })

  it('shows the customer links and name', async () => {
    const { wrapper } = await mountHeader(customer)

    expect(wrapper.text()).toContain('Bonjour, Alice')
    expect(wrapper.text()).toContain('Mes commandes')
    expect(wrapper.text()).toContain('Panier')
    expect(wrapper.text()).not.toContain('Connexion')
  })

  it('shows the admin links instead of the cart', async () => {
    const { wrapper } = await mountHeader({ ...customer, role: 'ADMIN' })

    expect(wrapper.text()).toContain('Produits')
    expect(wrapper.text()).toContain('Commandes')
    expect(wrapper.text()).not.toContain('Panier')
  })

  it('shows how many items are in the cart', async () => {
    const { wrapper } = await mountHeader(null)

    expect(wrapper.find('.badge').exists()).toBe(false)

    useCartStore().add(
      {
        id: 1,
        name: 'Mug UPPA',
        description: null,
        price: 8,
        stock: 60,
        imageUrl: null,
      },
      3,
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.get('.badge').text()).toBe('3')
  })

  it('logs out and goes back to the catalog', async () => {
    const { wrapper, router, auth } = await mountHeader(customer)

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(auth.isAuthenticated).toBe(false)
    expect(router.currentRoute.value.name).toBe('catalog')
  })
})
