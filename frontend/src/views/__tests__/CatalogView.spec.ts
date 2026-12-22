import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { fetchProducts } from '@/api/products'
import type { Product } from '@/api/types'
import CatalogView from '../CatalogView.vue'

vi.mock('@/api/products', () => ({ fetchProducts: vi.fn<typeof fetchProducts>() }))
const fetchProductsMock = vi.mocked(fetchProducts)

const bds = { id: 2, name: 'BDS Anglet', slug: 'bds-anglet', initials: 'BDS' }

const products: Product[] = [
  {
    id: 1,
    name: 'Mug UPPA',
    description: null,
    price: 8,
    stock: 60,
    imageUrl: null,
    association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
  },
  {
    id: 2,
    name: 'T-shirt BDE',
    description: null,
    price: 15,
    stock: 0,
    imageUrl: null,
    association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
  },
]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'catalog', component: { render: () => null } },
    { path: '/products/:id', name: 'product', component: { render: () => null } },
  ],
})

function mountCatalog() {
  return mount(CatalogView, { global: { plugins: [router] } })
}

describe('CatalogView', () => {
  // Start the router on a page, otherwise RouterLink warns about an empty location
  beforeAll(() => router.push('/'))

  beforeEach(() => {
    fetchProductsMock.mockReset()
  })

  it('shows a loading message, then one card per product', async () => {
    fetchProductsMock.mockResolvedValue(products)

    const wrapper = mountCatalog()
    expect(wrapper.text()).toContain('Chargement des produits')

    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(wrapper.text()).toContain('Mug UPPA')
    expect(wrapper.text()).toContain('Épuisé')
    expect(wrapper.text()).toContain('2 produits')
  })

  it('says so when the catalog is empty', async () => {
    fetchProductsMock.mockResolvedValue([])

    const wrapper = mountCatalog()
    await flushPromises()

    expect(wrapper.text()).toContain('Aucun produit pour le moment')
  })

  it('shows an error and loads again on retry', async () => {
    fetchProductsMock.mockRejectedValueOnce(new ApiError(500, 'Internal server error'))
    fetchProductsMock.mockResolvedValueOnce(products)

    const wrapper = mountCatalog()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible de charger le catalogue.')

    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(fetchProductsMock).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('article')).toHaveLength(2)
  })

  it('explains when the server cannot be reached', async () => {
    fetchProductsMock.mockRejectedValue(new ApiError(0, 'Le serveur est injoignable.'))

    const wrapper = mountCatalog()
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Le serveur est injoignable.')
  })

  it('filters by association and keeps the choice in the URL', async () => {
    fetchProductsMock.mockResolvedValue([
      ...products,
      { ...products[0]!, id: 3, name: 'Gourde inox', association: bds },
    ])
    const wrapper = mountCatalog()
    await flushPromises()

    const chips = wrapper.findAll('[aria-label="Filtrer par association"] button')
    expect(chips.map((c) => c.text())).toEqual(['Toutes', 'BDE Sciences', 'BDS Anglet'])

    await chips[2]!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query.association).toBe('bds-anglet')
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.text()).toContain('1 produit')

    await chips[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.association).toBeUndefined()
    expect(wrapper.findAll('article')).toHaveLength(3)
  })
})
