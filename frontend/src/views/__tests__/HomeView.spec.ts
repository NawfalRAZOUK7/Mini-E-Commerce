import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { fetchProducts } from '@/api/products'
import type { Product } from '@/api/types'
import HomeView from '../HomeView.vue'

vi.mock('@/api/products', () => ({ fetchProducts: vi.fn<typeof fetchProducts>() }))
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
  ],
})

function mountHome() {
  return mount(HomeView, { global: { plugins: [router] } })
}

describe('HomeView', () => {
  beforeAll(() => router.push('/'))

  beforeEach(() => {
    fetchProductsMock.mockReset()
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
