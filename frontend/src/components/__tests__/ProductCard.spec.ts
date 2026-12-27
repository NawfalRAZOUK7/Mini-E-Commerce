import { beforeEach, beforeAll, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import type { Product } from '@/api/types'
import ProductCard from '../ProductCard.vue'

const sweat: Product = {
  id: 3,
  name: 'Sweat à capuche BDE',
  description: 'Sweat brodé aux couleurs du BDE.',
  price: 35,
  stock: 25,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'catalog', component: { render: () => null } },
    { path: '/products/:id', name: 'product', component: { render: () => null } },
  ],
})

function mountCard(product: Product) {
  return mount(ProductCard, { props: { product }, global: { plugins: [router] } })
}

describe('ProductCard', () => {
  // #88: the cards have the heart of the favorites, which reads a store
  beforeEach(() => setActivePinia(createPinia()))

  // Start the router on a page, otherwise RouterLink warns about an empty location
  beforeAll(() => router.push('/'))

  it('shows the name, the association and the price', () => {
    const wrapper = mountCard(sweat)

    expect(wrapper.get('h2').text()).toBe('Sweat à capuche BDE')
    expect(wrapper.get('.card__asso').text()).toBe('BDE Sciences')
    expect(wrapper.text()).toMatch(/35,00\s€/)
  })

  it('links to the product page', () => {
    expect(mountCard(sweat).get('a').attributes('href')).toBe('/products/3')
  })

  it('shows the image when there is one, an illustration otherwise', () => {
    expect(mountCard(sweat).find('img').exists()).toBe(false)
    expect(mountCard(sweat).find('.card__art svg').exists()).toBe(true)

    const img = mountCard({ ...sweat, imageUrl: '/img/sweat.jpg' }).get('img')
    expect(img.attributes('src')).toBe('/img/sweat.jpg')
    expect(img.attributes('alt')).toBe('Sweat à capuche BDE')
  })

  it('warns when few items are left', () => {
    expect(
      mountCard({ ...sweat, stock: 3 })
        .get('.card__stock')
        .text(),
    ).toBe('Plus que 3')
    expect(mountCard(sweat).find('.card__stock').exists()).toBe(false)
  })

  it('marks a sold-out product', () => {
    const wrapper = mountCard({ ...sweat, stock: 0 })

    expect(wrapper.get('.card__stock').text()).toBe('Épuisé')
    expect(wrapper.text()).toContain('Indisponible')
    expect(wrapper.get('article').classes()).toContain('card--soldout')
  })

  it('shows the date and the place of a ticket, "Complet" once sold out (#123)', () => {
    const gala = {
      ...sweat,
      type: 'TICKET' as const,
      event: { startsAt: '2027-06-12T18:30:00.000Z', place: 'Casino de Biarritz' },
    }
    expect(mountCard(gala).get('.card__event').text()).toContain('Casino de Biarritz')
    expect(
      mountCard({ ...gala, stock: 0 })
        .get('.card__stock')
        .text(),
    ).toBe('Complet')
    expect(mountCard(sweat).find('.card__event').exists()).toBe(false)
  })
})
