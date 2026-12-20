import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { fetchMyOrders } from '@/api/orders'
import type { Order } from '@/api/types'
import OrdersView from '../OrdersView.vue'

vi.mock('@/api/orders', () => ({ fetchMyOrders: vi.fn<typeof fetchMyOrders>() }))
const fetchMyOrdersMock = vi.mocked(fetchMyOrders)

const orders: Order[] = [
  {
    id: 42,
    status: 'CONFIRMED',
    totalAmount: 31,
    createdAt: '2026-12-18T10:00:00.000Z',
    association: {
      id: 1,
      name: 'BDE Sciences',
      slug: 'bde-sciences',
      initials: 'BDE',
      pickupLocation: 'Local du BDE',
    },
    items: [
      { productId: 1, name: 'Mug UPPA', quantity: 2, unitPrice: 8 },
      { productId: 2, name: 'T-shirt BDE', quantity: 1, unitPrice: 15 },
    ],
  },
  {
    id: 7,
    status: 'CANCELLED',
    totalAmount: 8,
    createdAt: '2026-12-01T09:00:00.000Z',
    association: {
      id: 1,
      name: 'BDE Sciences',
      slug: 'bde-sciences',
      initials: 'BDE',
      pickupLocation: 'Local du BDE',
    },
    items: [{ productId: 1, name: 'Mug UPPA', quantity: 1, unitPrice: 8 }],
  },
]

async function mountOrders(path = '/orders') {
  const Empty = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'catalog', component: Empty },
      { path: '/orders', name: 'orders', component: Empty },
    ],
  })
  await router.push(path)
  return mount(OrdersView, { global: { plugins: [router] } })
}

describe('OrdersView', () => {
  beforeEach(() => {
    fetchMyOrdersMock.mockReset()
  })

  it('lists the orders with their items, status and total', async () => {
    fetchMyOrdersMock.mockResolvedValue(orders)

    const wrapper = await mountOrders()
    await flushPromises()

    const cards = wrapper.findAll('.order')
    expect(cards).toHaveLength(2)
    expect(cards[0]?.text()).toContain('Commande n° 42')
    expect(cards[0]?.text()).toContain('2 × Mug UPPA')
    expect(cards[0]?.text()).toContain('Confirmée')
    expect(cards[0]?.text()).toMatch(/31,00\s€/)
    expect(cards[0]?.text()).toContain('BDE Sciences')
    expect(cards[0]?.text()).toContain('Retrait : Local du BDE')
    expect(cards[1]?.text()).toContain('Annulée')
  })

  it('thanks the customer and highlights the order just placed', async () => {
    fetchMyOrdersMock.mockResolvedValue(orders)

    const wrapper = await mountOrders('/orders?placed=42')
    await flushPromises()

    expect(wrapper.text()).toContain('Votre commande n° 42 est confirmée')
    expect(wrapper.get('.order--new').text()).toContain('Commande n° 42')
  })

  it('thanks the customer for the orders of several associations', async () => {
    fetchMyOrdersMock.mockResolvedValue(orders)

    const wrapper = await mountOrders('/orders?placed=42,7')
    await flushPromises()

    expect(wrapper.text()).toContain('Vos commandes n° 42, 7 sont confirmées')
    expect(wrapper.findAll('.order--new')).toHaveLength(2)
  })

  it('says when there is no order yet', async () => {
    fetchMyOrdersMock.mockResolvedValue([])

    const wrapper = await mountOrders()
    await flushPromises()

    expect(wrapper.text()).toContain('pas encore passé de commande')
  })

  it('shows an error and loads again on retry', async () => {
    fetchMyOrdersMock.mockRejectedValueOnce(new ApiError(500, 'Internal server error'))
    fetchMyOrdersMock.mockResolvedValueOnce(orders)

    const wrapper = await mountOrders()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible de charger vos commandes.')

    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.order')).toHaveLength(2)
  })
})
