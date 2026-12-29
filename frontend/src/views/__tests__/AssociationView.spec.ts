import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { fetchAssociation } from '@/api/associations'
import { ApiError } from '@/api/http'
import { fetchCatalog } from '@/api/products'
import type { Association, Product } from '@/api/types'
import AssociationView from '../AssociationView.vue'

vi.mock('@/api/associations', () => ({ fetchAssociation: vi.fn<typeof fetchAssociation>() }))
vi.mock('@/api/products', () => ({ fetchCatalog: vi.fn<typeof fetchCatalog>() }))

const bds: Association = {
  id: 2,
  name: 'BDS Anglet',
  slug: 'bds-anglet',
  initials: 'BDS',
  description: 'Le sport sur le campus d’Anglet.',
  pickupLocation: 'Gymnase, bureau du BDS',
}

const gourde: Product = {
  id: 5,
  name: 'Gourde inox',
  description: null,
  price: 18,
  stock: 30,
  imageUrl: null,
  association: { id: 2, name: 'BDS Anglet', slug: 'bds-anglet', initials: 'BDS' },
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { render: () => null } },
    { path: '/catalogue', name: 'catalog', component: { render: () => null } },
    { path: '/associations', name: 'associations', component: { render: () => null } },
    { path: '/products/:id', name: 'product', component: { render: () => null } },
  ],
})

function mountView(slug = 'bds-anglet') {
  return mount(AssociationView, { props: { slug }, global: { plugins: [router] } })
}

describe('AssociationView (#121)', () => {
  // #88: the cards have the heart of the favorites, which reads a store
  beforeEach(() => setActivePinia(createPinia()))

  beforeEach(async () => {
    await router.replace('/')
    vi.mocked(fetchAssociation).mockReset().mockResolvedValue(bds)
    vi.mocked(fetchCatalog)
      .mockReset()
      .mockResolvedValue({ items: [gourde], total: 1 })
  })

  it('shows the association, where to collect and its products', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(fetchAssociation).toHaveBeenCalledWith('bds-anglet')
    expect(fetchCatalog).toHaveBeenCalledWith({ association: 'bds-anglet', limit: 100 })
    expect(wrapper.get('h1').text()).toBe('BDS Anglet')
    expect(wrapper.text()).toContain('Le sport sur le campus d’Anglet.')
    expect(wrapper.text()).toContain('Gymnase, bureau du BDS')
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.find('a[href="/catalogue?association=bds-anglet"]').exists()).toBe(true)
  })

  it('says when the association sells nothing yet', async () => {
    vi.mocked(fetchCatalog).mockResolvedValue({ items: [], total: 0 })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('ne vend rien pour le moment')
  })

  it('answers "not found" for an unknown or deactivated association', async () => {
    vi.mocked(fetchAssociation).mockRejectedValue(new ApiError(404, 'Not found'))
    const wrapper = mountView('nope')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Association introuvable')
  })

  it('loads the new association when the slug changes', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.setProps({ slug: 'cine-club' })
    await flushPromises()

    expect(fetchAssociation).toHaveBeenLastCalledWith('cine-club')
  })
})
