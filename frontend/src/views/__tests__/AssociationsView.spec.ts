import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { fetchAssociations } from '@/api/associations'
import { ApiError } from '@/api/http'
import type { Association } from '@/api/types'
import AssociationsView from '../AssociationsView.vue'

vi.mock('@/api/associations', () => ({ fetchAssociations: vi.fn<typeof fetchAssociations>() }))

const associations: Association[] = [
  {
    id: 1,
    name: 'BDE Sciences',
    slug: 'bde-sciences',
    initials: 'BDE',
    description: 'Le bureau des élèves de la fac de sciences.',
    pickupLocation: 'Local du BDE',
    productCount: 4,
  },
  {
    id: 2,
    name: 'Ciné Club',
    slug: 'cine-club',
    initials: 'CC',
    description: null,
    pickupLocation: null,
    productCount: 0,
  },
]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { render: () => null } },
    { path: '/associations/:slug', name: 'association', component: { render: () => null } },
  ],
})

function mountView() {
  return mount(AssociationsView, { global: { plugins: [router] } })
}

describe('AssociationsView (#121)', () => {
  beforeEach(async () => {
    await router.replace('/')
    vi.mocked(fetchAssociations).mockReset().mockResolvedValue(associations)
  })

  it('lists the associations with a link to their page', async () => {
    const wrapper = mountView()
    expect(wrapper.text()).toContain('Chargement des associations')
    await flushPromises()

    const cards = wrapper.findAll('.card')
    expect(cards).toHaveLength(2)
    expect(cards[0]!.attributes('href')).toBe('/associations/bde-sciences')
    expect(cards[0]!.text()).toContain('4 produits')
    expect(cards[0]!.text()).toContain('Retrait : Local du BDE')
    expect(cards[1]!.text()).toContain('Pas encore de produit')
  })

  it('shows an error and loads again on retry', async () => {
    vi.mocked(fetchAssociations).mockRejectedValueOnce(new ApiError(500, 'boom'))
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain(
      'Impossible de charger les associations.',
    )
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('.card')).toHaveLength(2)
  })
})
