import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import type { Product } from '@/api/types'
import { useCartStore } from '@/stores/cart'
import CartView from '../CartView.vue'

const mug: Product = {
  id: 1,
  name: 'Mug UPPA',
  description: null,
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}
const tshirt: Product = { ...mug, id: 2, name: 'T-shirt BDE', price: 15, stock: 3 }

const Empty = { render: () => null }
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'catalog', component: Empty },
    { path: '/products/:id', name: 'product', component: Empty },
    { path: '/checkout', name: 'checkout', component: Empty },
  ],
})

function mountCart() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return {
    cart: useCartStore(),
    mountView: () => mount(CartView, { global: { plugins: [pinia, router] } }),
  }
}

describe('CartView', () => {
  // Start the router on a page, otherwise RouterLink warns about an empty location
  beforeAll(() => router.push('/'))

  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })

  it('says when the cart is empty and links to the catalog', () => {
    const { mountView } = mountCart()
    const wrapper = mountView()

    expect(wrapper.text()).toContain('Ton panier est vide')
    expect(wrapper.get('a').attributes('href')).toBe('/')
  })

  it('lists the lines with their totals and the cart total', () => {
    const { cart, mountView } = mountCart()
    cart.add(mug, 2)
    cart.add(tshirt)

    const wrapper = mountView()

    expect(wrapper.findAll('li.line')).toHaveLength(2)
    expect(wrapper.text()).toMatch(/16,00\s€/)
    expect(wrapper.text()).toContain('3 articles')
    expect(wrapper.get('.summary__total').text()).toMatch(/31,00\s€/)
  })

  it('changes a quantity with the − and + buttons, capped by the stock', async () => {
    const { cart, mountView } = mountCart()
    cart.add(tshirt)
    const wrapper = mountView()
    const plus = () => wrapper.get('button[aria-label="Ajouter un T-shirt BDE"]')
    const minus = () => wrapper.get('button[aria-label="Retirer un T-shirt BDE"]')

    expect(minus().attributes('disabled')).toBeDefined()
    await plus().trigger('click')
    await plus().trigger('click')

    expect(cart.quantityOf(tshirt.id)).toBe(3)
    expect(plus().attributes('disabled')).toBeDefined()

    await minus().trigger('click')
    expect(cart.quantityOf(tshirt.id)).toBe(2)
  })

  it('groups the lines by association, with a subtotal each', () => {
    const { cart, mountView } = mountCart()
    cart.add(mug, 2)
    cart.add(tshirt)
    const wrapper = mountView()

    expect(wrapper.findAll('.group')).toHaveLength(1)
    expect(wrapper.get('.group__subtotal').text()).toMatch(/31,00\s€/)
  })

  it('removes a line', async () => {
    const { cart, mountView } = mountCart()
    cart.add(mug)
    cart.add(tshirt)
    const wrapper = mountView()

    await wrapper.get('button[aria-label="Retirer Mug UPPA du panier"]').trigger('click')

    expect(wrapper.findAll('li.line')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Mug UPPA')
  })

  it('empties the cart', async () => {
    const { cart, mountView } = mountCart()
    cart.add(mug)
    const wrapper = mountView()

    const clear = wrapper.findAll('button').find((b) => b.text() === 'Vider le panier')
    await clear?.trigger('click')

    expect(wrapper.text()).toContain('Ton panier est vide')
  })

  it('links to the checkout', () => {
    const { cart, mountView } = mountCart()
    cart.add(mug)

    const link = mountView()
      .findAll('a')
      .find((a) => a.text() === 'Passer la commande →')

    expect(link?.attributes('href')).toBe('/checkout')
  })
})
