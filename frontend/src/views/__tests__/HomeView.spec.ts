import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { fetchAssociations } from '@/api/associations'
import { fetchProducts } from '@/api/products'
import type { Product } from '@/api/types'
import HomeView from '../HomeView.vue'

vi.mock('@/api/products', () => ({ fetchProducts: vi.fn<typeof fetchProducts>() }))
vi.mock('@/api/associations', () => ({ fetchAssociations: vi.fn<typeof fetchAssociations>() }))
const fetchProductsMock = vi.mocked(fetchProducts)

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
]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'home', component: { render: () => null } },
    { path: '/catalogue', name: 'catalog', component: { render: () => null } },
    { path: '/associations/:slug', name: 'association', component: { render: () => null } },
  ],
})

function mountHome() {
  return mount(HomeView, { global: { plugins: [router] } })
}

describe('HomeView', () => {
  // #88: the cards have the heart of the favorites, which reads a store
  beforeEach(() => setActivePinia(createPinia()))

  beforeAll(() => router.push('/'))

  beforeEach(() => {
    fetchProductsMock.mockReset()
    vi.mocked(fetchAssociations).mockReset().mockRejectedValue(new Error('offline'))
  })

  it('links each association of the band to its page (#121)', async () => {
    fetchProductsMock.mockResolvedValue(products)
    // As many as the fallback list: the band must still switch to the real ones
    vi.mocked(fetchAssociations).mockResolvedValue(
      ['bds-anglet', 'b', 'c', 'd', 'e', 'f'].map((slug, i) => ({
        id: i + 1,
        name: i === 0 ? 'BDS Anglet' : `Asso ${slug}`,
        slug,
        initials: 'AS',
        description: null,
        pickupLocation: null,
      })),
    )

    const wrapper = mountHome()
    await flushPromises()

    const links = wrapper.findAll('.marquee a')
    expect(links[0]!.attributes('href')).toBe('/associations/bds-anglet')
    expect(links[0]!.text()).toContain('BDS Anglet')
    // The copy that makes the loop is not focusable
    expect(links[0]!.attributes('tabindex')).toBeUndefined()
    expect(links[6]!.attributes('tabindex')).toBe('-1')
  })

  it('keeps a band of associations when the API does not answer', async () => {
    fetchProductsMock.mockResolvedValue(products)

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('.marquee').text()).toContain('Ciné Club')
    expect(wrapper.findAll('.marquee a')).toHaveLength(0)
  })

  it('has one main title and links to the catalog', async () => {
    fetchProductsMock.mockResolvedValue(products)

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.findAll('h1')).toHaveLength(1)
    expect(wrapper.get('h1').text()).toBe('Tout le campus, dans ton sac.')
    expect(wrapper.findAll('a[href="/catalogue"]').length).toBeGreaterThan(0)
  })

  it('shows the products of the API in the showcase', async () => {
    fetchProductsMock.mockResolvedValue(products)

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('.wall__grid').text()).toContain('Mug UPPA')
  })

  it('still shows the page when the API is down', async () => {
    fetchProductsMock.mockRejectedValue(new Error('offline'))

    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.find('.wall__grid').exists()).toBe(false)
    expect(wrapper.text()).toContain('Trois marches.')
    expect(wrapper.text()).toContain('Ton asso n’est pas encore là ?')
  })

  it('lists the associations once for screen readers', async () => {
    fetchProductsMock.mockResolvedValue([])

    const wrapper = mountHome()
    await flushPromises()

    const visible = wrapper
      .findAll('.marquee__item')
      .filter((item) => !item.attributes('aria-hidden'))
    expect(visible).toHaveLength(6)
  })
})
