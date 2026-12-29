import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { fetchAssociations } from '@/api/associations'
import { fetchCategories } from '@/api/categories'
import { fetchCatalog } from '@/api/products'
import type { Association, Category, Product } from '@/api/types'
import CatalogView from '../CatalogView.vue'

vi.mock('@/api/products', () => ({ fetchCatalog: vi.fn<typeof fetchCatalog>() }))
vi.mock('@/api/associations', () => ({ fetchAssociations: vi.fn<typeof fetchAssociations>() }))
vi.mock('@/api/categories', () => ({ fetchCategories: vi.fn<typeof fetchCategories>() }))
const fetchCatalogMock = vi.mocked(fetchCatalog)

const categories: Category[] = [
  { id: 1, name: 'Vêtements', slug: 'vetements', productCount: 3 },
  { id: 2, name: 'Alimentation', slug: 'alimentation', productCount: 0 },
  { id: 3, name: 'Billetterie', slug: 'billetterie', productCount: 2 },
]

const associations: Association[] = [
  {
    id: 1,
    name: 'BDE Sciences',
    slug: 'bde-sciences',
    initials: 'BDE',
    description: null,
    pickupLocation: null,
  },
  {
    id: 2,
    name: 'BDS Anglet',
    slug: 'bds-anglet',
    initials: 'BDS',
    description: null,
    pickupLocation: null,
  },
]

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

/** The query of the last call to the API. */
function lastQuery() {
  return fetchCatalogMock.mock.lastCall?.[0]
}

describe('CatalogView', () => {
  // #88: the cards have the heart of the favorites, which reads a store
  beforeEach(() => setActivePinia(createPinia()))

  beforeEach(async () => {
    await router.replace('/')
    fetchCatalogMock.mockReset().mockResolvedValue({ items: products, total: 2 })
    vi.mocked(fetchAssociations).mockReset().mockResolvedValue(associations)
    vi.mocked(fetchCategories).mockReset().mockResolvedValue(categories)
  })

  it('shows a loading message, then one card per product', async () => {
    const wrapper = mountCatalog()
    expect(wrapper.text()).toContain('Chargement des produits')

    await flushPromises()
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(wrapper.text()).toContain('Mug UPPA')
    expect(wrapper.text()).toContain('Épuisé')
    expect(wrapper.text()).toContain('2 produits')
    expect(lastQuery()).toEqual({ page: 1, limit: 12 })
  })

  it('says so when the catalog is empty', async () => {
    fetchCatalogMock.mockResolvedValue({ items: [], total: 0 })

    const wrapper = mountCatalog()
    await flushPromises()

    expect(wrapper.text()).toContain('Aucun produit pour le moment')
  })

  it('shows an error and loads again on retry', async () => {
    fetchCatalogMock.mockRejectedValueOnce(new ApiError(500, 'Internal server error'))

    const wrapper = mountCatalog()
    await flushPromises()
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('Impossible de charger le catalogue.')

    await alert.get('button').trigger('click')
    await flushPromises()
    expect(fetchCatalogMock).toHaveBeenCalledTimes(2)
    expect(wrapper.findAll('article')).toHaveLength(2)
  })

  it('explains when the server cannot be reached', async () => {
    fetchCatalogMock.mockRejectedValue(new ApiError(0, 'Le serveur est injoignable.'))

    const wrapper = mountCatalog()
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Le serveur est injoignable.')
  })

  it('filters by association and keeps the choice in the URL', async () => {
    const wrapper = mountCatalog()
    await flushPromises()

    const chips = wrapper.findAll('[aria-label="Filtrer par association"] button')
    expect(chips.map((c) => c.text())).toEqual(['Toutes', 'BDE Sciences', 'BDS Anglet'])

    await chips[2]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.association).toBe('bds-anglet')
    expect(lastQuery()).toMatchObject({ association: 'bds-anglet' })

    await chips[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.association).toBeUndefined()
    expect(lastQuery()?.association).toBeUndefined()
  })

  it('searches once the customer stops typing, from page 1', async () => {
    await router.replace('/?page=3')
    const wrapper = mountCatalog()
    await flushPromises()

    await wrapper.get('[name="q"]').setValue('  sweat ')
    expect(router.currentRoute.value.query.q).toBeUndefined()

    // Real timers: the search waits 300 ms
    await new Promise((resolve) => setTimeout(resolve, 350))
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ q: 'sweat' })
    expect(lastQuery()).toMatchObject({ q: 'sweat', page: 1 })
  })

  it('sorts and keeps the sort in the URL', async () => {
    const wrapper = mountCatalog()
    await flushPromises()

    await wrapper.get('select[name="sort"]').setValue('price_asc')
    await flushPromises()

    expect(router.currentRoute.value.query.sort).toBe('price_asc')
    expect(lastQuery()).toMatchObject({ sort: 'price_asc' })
  })

  describe('categories (#122)', () => {
    const chips = (wrapper: ReturnType<typeof mountCatalog>) =>
      wrapper.findAll('[aria-label="Filtrer par catégorie"] button')

    it('filters by category, without the empty ones, and keeps it in the URL', async () => {
      const wrapper = mountCatalog()
      await flushPromises()

      expect(chips(wrapper).map((c) => c.text())).toEqual(['Tout', 'Vêtements', 'Billetterie'])

      await chips(wrapper)[2]!.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query.category).toBe('billetterie')
      expect(lastQuery()).toMatchObject({ category: 'billetterie' })

      await chips(wrapper)[0]!.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query.category).toBeUndefined()
      expect(lastQuery()?.category).toBeUndefined()
    })

    it('keeps an empty category chosen in the URL', async () => {
      await router.replace('/?category=alimentation')
      const wrapper = mountCatalog()
      await flushPromises()

      expect(lastQuery()).toMatchObject({ category: 'alimentation' })
      expect(chips(wrapper).map((c) => c.text())).toContain('Alimentation')
    })

    it('still shows the catalog when the categories cannot be loaded', async () => {
      vi.mocked(fetchCategories).mockRejectedValue(new Error('down'))
      const wrapper = mountCatalog()
      await flushPromises()

      expect(wrapper.find('[aria-label="Filtrer par catégorie"]').exists()).toBe(false)
      expect(wrapper.text()).toContain(products[0]!.name)
    })
  })

  it('starts from the filters of the URL', async () => {
    await router.replace('/?q=mug&association=bde-sciences&sort=newest&page=2')
    const wrapper = mountCatalog()
    await flushPromises()

    expect(lastQuery()).toEqual({
      q: 'mug',
      association: 'bde-sciences',
      sort: 'newest',
      page: 2,
      limit: 12,
    })
    expect((wrapper.get('[name="q"]').element as HTMLInputElement).value).toBe('mug')
  })

  it('goes from page to page', async () => {
    fetchCatalogMock.mockResolvedValue({ items: products, total: 30 })
    const wrapper = mountCatalog()
    await flushPromises()

    expect(wrapper.text()).toContain('Page 1 sur 3')
    const [previous, next] = wrapper.findAll('nav[aria-label="Pages du catalogue"] button')
    expect(previous!.attributes('disabled')).toBeDefined()

    await next!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBe('2')
    expect(lastQuery()).toMatchObject({ page: 2 })
  })

  it('offers to clear the filters when nothing matches', async () => {
    await router.replace('/?q=zzz')
    fetchCatalogMock.mockResolvedValue({ items: [], total: 0 })
    const wrapper = mountCatalog()
    await flushPromises()

    expect(wrapper.text()).toContain('Aucun produit ne correspond à votre recherche.')
    const clear = wrapper.findAll('button').find((b) => b.text() === 'Effacer les filtres')
    await clear!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({})
  })
})
