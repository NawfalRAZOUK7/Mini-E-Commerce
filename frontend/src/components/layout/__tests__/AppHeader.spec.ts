import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import type { User } from '@/api/types'
import { useTheme } from '@/composables/useTheme'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import AppHeader from '../AppHeader.vue'

const Empty = { render: () => null }
const ROUTE_NAMES = [
  'home',
  'catalog',
  'associations',
  'cart',
  'account',
  'login',
  'register',
  'orders',
  'favorites',
  'admin-dashboard',
  'admin-products',
  'admin-orders',
  'admin-associations',
  'admin-users',
  'manager-dashboard',
  'manager-products',
  'manager-orders',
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
      path: name === 'home' ? '/' : `/${name}`,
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
    expect(wrapper.find('a[href="/associations"]').exists()).toBe(true)
  })

  it('shows the customer links and name', async () => {
    const { wrapper } = await mountHeader(customer)

    expect(wrapper.text()).toContain('Bonjour, Alice')
    expect(wrapper.find('a[href="/account"]').text()).toContain('Bonjour, Alice')
    expect(wrapper.text()).toContain('Mes commandes')
    expect(wrapper.get('a[href="/favorites"]').text()).toBe('Favoris')
    expect(wrapper.text()).toContain('Panier')
    expect(wrapper.text()).not.toContain('Connexion')
  })

  it('shows the admin links instead of the cart', async () => {
    const { wrapper } = await mountHeader({ ...customer, role: 'ADMIN' })

    expect(wrapper.text()).toContain('Produits')
    expect(wrapper.text()).toContain('Commandes')
    expect(wrapper.get('a[href="/admin-dashboard"]').text()).toBe('Tableau de bord')
    expect(wrapper.text()).not.toContain('Panier')
    // The admin gets the back office page of the associations, not the public one
    expect(wrapper.find('a[href="/associations"]').exists()).toBe(false)
  })

  it('shows the manager links instead of the cart and the orders', async () => {
    const { wrapper } = await mountHeader({ ...customer, role: 'MANAGER', associationId: 1 })

    expect(wrapper.text()).toContain('Mes produits')
    expect(wrapper.get('a[href="/manager-dashboard"]').text()).toBe('Tableau de bord')
    expect(wrapper.text()).toContain('Commandes')
    expect(wrapper.text()).not.toContain('Mes commandes')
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
        association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
      },
      3,
    )
    await wrapper.vm.$nextTick()

    expect(wrapper.get('.badge').text()).toBe('3')
  })

  it('logs out and goes back to the home page', async () => {
    const { wrapper, router, auth } = await mountHeader(customer)

    await wrapper.get('.logout').trigger('click')
    await flushPromises()

    expect(auth.isAuthenticated).toBe(false)
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('opens and closes the menu of small screens', async () => {
    const { wrapper, router } = await mountHeader(null)
    const burger = wrapper.get('[aria-controls="main-menu"]')

    expect(burger.attributes('aria-expanded')).toBe('false')
    await burger.trigger('click')
    expect(burger.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('#main-menu').classes()).toContain('menu--open')

    // Any navigation closes it
    await router.push('/login')
    await flushPromises()
    expect(burger.attributes('aria-expanded')).toBe('false')
  })

  it('switches between the light and the dark theme', async () => {
    const { wrapper } = await mountHeader(null)
    const toggle = wrapper.get('.header__theme')

    document.documentElement.dataset.theme = 'light'
    useTheme().setTheme('light')
    await wrapper.vm.$nextTick()
    expect(toggle.attributes('aria-label')).toBe('Passer en mode sombre')

    await toggle.trigger('click')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(toggle.attributes('aria-label')).toBe('Passer en mode clair')
  })
})
