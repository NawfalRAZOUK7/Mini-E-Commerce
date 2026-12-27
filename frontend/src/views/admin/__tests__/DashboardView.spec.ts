import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { fetchStats, type Stats } from '@/api/stats'
import DashboardView from '../DashboardView.vue'

/** Intl puts narrow no-break spaces in amounts ("36,00 €"): compare with plain ones. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

vi.mock('@/api/stats', async (original) => ({
  ...(await original<typeof import('@/api/stats')>()),
  fetchStats: vi.fn<typeof fetchStats>(),
}))

const stats: Stats = {
  period: { days: 30, from: '2026-11-28', to: '2026-12-27' },
  revenue: 68,
  orders: 5,
  averageBasket: 13.6,
  customers: 3,
  byStatus: { CONFIRMED: 4, READY: 0, PICKED_UP: 1, CANCELLED: 2 },
  daily: [
    { date: '2026-12-26', orders: 0, revenue: 0 },
    { date: '2026-12-27', orders: 5, revenue: 68 },
  ],
  topProducts: [{ productId: 3, name: 'Mug UPPA', quantity: 4, revenue: 32 }],
  lowStock: 1,
}

const Empty = { render: () => null }

async function mountView(managerPage = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['admin-orders', 'admin-products', 'manager-orders', 'manager-products'].map(
      (name) => ({ path: `/${name}`, name, component: Empty }),
    ),
  })
  const wrapper = mount(DashboardView, { props: { managerPage }, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

describe('DashboardView (#84, #92)', () => {
  beforeEach(() => {
    vi.mocked(fetchStats).mockReset().mockResolvedValue(stats)
  })

  it('shows the numbers of the last 30 days by default', async () => {
    const wrapper = await mountView(true)

    expect(fetchStats).toHaveBeenCalledWith(30)
    const tiles = wrapper.findAll('.bo-stat').map((t) => plain(t.text()))
    expect(tiles[0]).toContain('68,00 €')
    expect(tiles[1]).toContain('5')
    expect(tiles[2]).toContain('13,60 €')
    expect(tiles[4]).toContain('1')
    expect(wrapper.text()).toContain('Mug UPPA')
    expect(wrapper.text()).toContain('ton association')
  })

  it('loads another period', async () => {
    const wrapper = await mountView()
    const chip = wrapper
      .findAll('[aria-label="Période"] button')
      .find((b) => b.text() === '7 jours')!

    await chip.trigger('click')
    await flushPromises()

    expect(fetchStats).toHaveBeenLastCalledWith(7)
  })

  it('links to the pages of the manager or of the admin', async () => {
    const manager = await mountView(true)
    expect(manager.find('a[href="/manager-orders"]').exists()).toBe(true)
    expect(manager.find('a[href="/manager-products"]').exists()).toBe(true)

    const admin = await mountView(false)
    expect(admin.find('a[href="/admin-orders"]').exists()).toBe(true)
  })

  it('shows every association to the admin', async () => {
    vi.mocked(fetchStats).mockResolvedValue({
      ...stats,
      associations: [
        { id: 2, name: 'BDS Anglet', slug: 'bds-anglet', orders: 2, revenue: 36 },
        { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', orders: 3, revenue: 32 },
      ],
    })
    const wrapper = await mountView()

    expect(wrapper.get('#associations-title').text()).toBe('Par association')
    expect(wrapper.text()).toContain('BDS Anglet')
  })

  it('says so when there is nothing to show', async () => {
    vi.mocked(fetchStats).mockResolvedValue({ ...stats, orders: 0, revenue: 0, topProducts: [] })
    const wrapper = await mountView(true)

    expect(wrapper.text()).toContain('Aucune commande sur cette période.')
    expect(wrapper.find('svg').exists()).toBe(false)
  })

  it('offers to try again when the API fails', async () => {
    vi.mocked(fetchStats).mockRejectedValueOnce(new ApiError(500, 'boom'))
    const wrapper = await mountView()
    expect(wrapper.get('[role="alert"]').text()).toContain('n’a pas pu être chargé')

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(plain(wrapper.text())).toContain('68,00 €')
  })
})
