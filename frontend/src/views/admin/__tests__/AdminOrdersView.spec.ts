import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import { fetchAllOrders, fetchOrdersCsv, updateOrderStatus } from '@/api/admin'
import { ApiError } from '@/api/http'
import { pickUpOrder } from '@/api/orders'
import type { AdminOrder } from '@/api/types'
import AdminOrdersView from '../AdminOrdersView.vue'

vi.mock('@/api/admin', () => ({
  fetchAllOrders: vi.fn<typeof fetchAllOrders>(),
  updateOrderStatus: vi.fn<typeof updateOrderStatus>(),
  fetchOrdersCsv: vi.fn<typeof fetchOrdersCsv>(),
}))
vi.mock('@/api/orders', () => ({ pickUpOrder: vi.fn<typeof pickUpOrder>() }))
vi.mock('@/utils/download', () => ({
  saveFile: vi.fn<typeof import('@/utils/download').saveFile>(),
}))
const fetchAllOrdersMock = vi.mocked(fetchAllOrders)

const bde = {
  id: 1,
  name: 'BDE Sciences',
  slug: 'bde-sciences',
  initials: 'BDE',
  pickupLocation: null,
}

const alice = { id: 1, email: 'alice@example.com', firstName: 'Alice', lastName: 'Martin' }

const orders: AdminOrder[] = [
  {
    id: 42,
    status: 'CONFIRMED',
    totalAmount: 31.1,
    createdAt: '2026-12-18T10:00:00.000Z',
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
    payment: null,
    customer: alice,
    association: bde,
    items: [{ productId: 1, name: 'Mug UPPA', quantity: 2, unitPrice: 8 }],
  },
  {
    id: 43,
    status: 'CONFIRMED',
    totalAmount: 0.2,
    createdAt: '2026-12-18T11:00:00.000Z',
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
    payment: null,
    customer: alice,
    association: bde,
    items: [{ productId: 3, name: 'Sticker', quantity: 1, unitPrice: 0.2 }],
  },
  {
    id: 7,
    status: 'CANCELLED',
    totalAmount: 100,
    createdAt: '2026-12-01T09:00:00.000Z',
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
    payment: null,
    customer: alice,
    association: bde,
    items: [{ productId: 1, name: 'Mug UPPA', quantity: 1, unitPrice: 8 }],
  },
]

describe('AdminOrdersView', () => {
  beforeEach(() => {
    fetchAllOrdersMock.mockReset()
    vi.mocked(updateOrderStatus).mockReset()
  })

  it('moves an order to its next step', async () => {
    fetchAllOrdersMock.mockResolvedValue(structuredClone(orders))
    vi.mocked(updateOrderStatus).mockResolvedValue({
      ...orders[0]!,
      status: 'READY',
      readyAt: '2026-12-20T10:00:00.000Z',
    })

    const wrapper = mount(AdminOrdersView)
    await flushPromises()
    const firstRow = () => wrapper.findAll('tbody tr')[0]!

    expect(wrapper.findAll('tbody tr')[2]?.find('.step').exists()).toBe(false)
    await firstRow().get('.step').trigger('click')
    await flushPromises()

    expect(updateOrderStatus).toHaveBeenCalledWith(42, 'READY')
    expect(firstRow().text()).toContain('Prête')
    expect(firstRow().get('.step').text()).toBe('Marquer retirée')
  })

  it('explains a refused step without hiding the list', async () => {
    fetchAllOrdersMock.mockResolvedValue(structuredClone(orders))
    vi.mocked(updateOrderStatus).mockRejectedValue(
      new ApiError(409, 'An order cannot go from CANCELLED to READY'),
    )

    const wrapper = mount(AdminOrdersView)
    await flushPromises()
    await wrapper.findAll('tbody tr')[0]!.get('.step').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('cannot go')
    expect(wrapper.findAll('tbody tr')).toHaveLength(3)
  })

  it('lists every order with its customer', async () => {
    fetchAllOrdersMock.mockResolvedValue(orders)

    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(3)
    expect(rows[0]?.text()).toContain('Alice Martin')
    expect(rows[0]?.text()).toContain('alice@example.com')
    expect(rows[0]?.text()).toContain('2 × Mug UPPA')
    expect(rows[0]?.text()).toContain('BDE Sciences')
    expect(rows[2]?.text()).toContain('Annulée')
  })

  it('counts only the confirmed orders in the revenue', async () => {
    fetchAllOrdersMock.mockResolvedValue(orders)

    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    const stats = wrapper.get('.stats').text()
    expect(stats).toContain('2')
    expect(stats).toMatch(/31,30\s€/)
  })

  it('says when there is no order', async () => {
    fetchAllOrdersMock.mockResolvedValue([])

    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    expect(wrapper.text()).toContain('Aucune commande pour le moment.')
  })

  it('shows an error and loads again on retry', async () => {
    fetchAllOrdersMock.mockRejectedValueOnce(new ApiError(500, 'Internal server error'))
    fetchAllOrdersMock.mockResolvedValueOnce(orders)

    const wrapper = mount(AdminOrdersView)
    await flushPromises()
    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('tbody tr')).toHaveLength(3)
  })

  it('filters the orders waiting for the association', async () => {
    fetchAllOrdersMock.mockResolvedValue([...orders, { ...orders[0]!, id: 44, status: 'READY' }])
    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    const chip = (label: string) => {
      const found = wrapper.findAll('.filters button').find((b) => b.text().startsWith(label))
      if (!found) throw new Error(`No filter "${label}"`)
      return found
    }
    expect(chip('À préparer').text()).toBe('À préparer (2)')

    await chip('À retirer').trigger('click')
    expect(wrapper.findAll('tbody tr').map((row) => row.find('td').text())).toEqual(['44'])
    expect(chip('À retirer').attributes('aria-pressed')).toBe('true')

    await chip('Toutes').trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(4)
  })

  it('shows the association name and no association column on the manager page', async () => {
    fetchAllOrdersMock.mockResolvedValue(orders)
    const wrapper = mount(AdminOrdersView, { props: { managerPage: true } })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Commandes de BDE Sciences')
    expect(wrapper.findAll('thead th').map((th) => th.text())).not.toContain('Association')
  })

  it('exports the orders as a CSV file', async () => {
    const { saveFile } = await import('@/utils/download')
    const csv = new Blob(['Commande;Date'], { type: 'text/csv' })
    vi.mocked(fetchOrdersCsv).mockResolvedValue(csv)
    fetchAllOrdersMock.mockResolvedValue(orders)
    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    const button = wrapper.findAll('button').find((b) => b.text() === 'Exporter CSV')!
    await button.trigger('click')
    await flushPromises()

    expect(saveFile).toHaveBeenCalledWith(
      csv,
      expect.stringMatching(/^commandes-\d{4}-\d{2}-\d{2}\.csv$/),
    )
  })

  it('offers the pickup desk when an order is ready, and updates its row (#119)', async () => {
    fetchAllOrdersMock.mockResolvedValue([{ ...orders[0]!, id: 44, status: 'READY' }])
    vi.mocked(pickUpOrder).mockResolvedValue({
      ...orders[0]!,
      id: 44,
      status: 'PICKED_UP',
      pickedUpAt: '2026-12-23T10:00:00Z',
    })
    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    await wrapper.get('[name="pickupCode"]').setValue('K7M2QX')
    await wrapper.get('.desk form').trigger('submit')
    await flushPromises()

    expect(pickUpOrder).toHaveBeenCalledWith('K7M2QX')
    expect(wrapper.text()).toContain('Commande n° 44 remise au client.')
    expect(wrapper.text()).toContain('Retirée')
  })

  it('hides the pickup desk while no order is ready', async () => {
    fetchAllOrdersMock.mockResolvedValue([{ ...orders[0]!, status: 'CONFIRMED' }])
    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    expect(wrapper.find('.desk').exists()).toBe(false)
  })

  it('shows the size of each item (#118)', async () => {
    fetchAllOrdersMock.mockResolvedValue([
      {
        ...orders[0]!,
        items: [
          {
            productId: 3,
            variantId: 12,
            variantLabel: 'XL',
            name: 'Sweat BDE',
            quantity: 1,
            unitPrice: 37,
          },
        ],
      },
    ])
    const wrapper = mount(AdminOrdersView)
    await flushPromises()

    expect(wrapper.text()).toContain('1 × Sweat BDE (XL)')
  })
})
