import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { cancelOrder, fetchInvoice, fetchMyOrders } from '@/api/orders'
import type { Order } from '@/api/types'
import OrdersView from '../OrdersView.vue'

vi.mock('@/api/orders', () => ({
  fetchMyOrders: vi.fn<typeof fetchMyOrders>(),
  cancelOrder: vi.fn<typeof cancelOrder>(),
  fetchInvoice: vi.fn<typeof fetchInvoice>(),
}))
vi.mock('@/utils/download', async (original) => ({
  ...(await original<typeof import('@/utils/download')>()),
  saveFile: vi.fn<typeof import('@/utils/download').saveFile>(),
}))
const fetchMyOrdersMock = vi.mocked(fetchMyOrders)

const orders: Order[] = [
  {
    id: 42,
    status: 'CONFIRMED',
    totalAmount: 31,
    createdAt: '2026-12-18T10:00:00.000Z',
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
    payment: null,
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
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
    payment: null,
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
    vi.mocked(cancelOrder).mockReset()
  })

  it('shows the progress of a confirmed order', async () => {
    fetchMyOrdersMock.mockResolvedValue(orders)

    const wrapper = await mountOrders()
    await flushPromises()

    const steps = wrapper.findAll('.order')[0]!.findAll('.timeline__step')
    expect(steps.map((step) => step.find('.timeline__label').text())).toEqual([
      'Confirmée',
      'Prête',
      'Retirée',
    ])
    expect(steps.map((step) => step.classes('timeline__step--done'))).toEqual([true, false, false])
    expect(wrapper.findAll('.order')[1]!.find('.timeline').exists()).toBe(false)
  })

  it('cancels a confirmed order after a second click', async () => {
    fetchMyOrdersMock.mockResolvedValue(structuredClone(orders))
    vi.mocked(cancelOrder).mockResolvedValue({
      ...orders[0]!,
      status: 'CANCELLED',
      cancelledAt: '2026-12-20T12:00:00.000Z',
    })

    const wrapper = await mountOrders()
    await flushPromises()
    const button = () => wrapper.findAll('.order')[0]!.get('.order__cancel')

    await button().trigger('click')
    expect(cancelOrder).not.toHaveBeenCalled()
    expect(button().text()).toBe('Confirmer l’annulation')

    await button().trigger('click')
    await flushPromises()

    expect(cancelOrder).toHaveBeenCalledWith(42)
    expect(wrapper.findAll('.order')[0]!.text()).toContain('Annulée')
    expect(wrapper.findAll('.order')[0]!.find('.order__cancel').exists()).toBe(false)
  })

  it('explains when the association already prepared the order', async () => {
    fetchMyOrdersMock.mockResolvedValue(structuredClone(orders))
    vi.mocked(cancelOrder).mockRejectedValue(
      new ApiError(409, 'Only a confirmed order can be cancelled; ask the association'),
    )

    const wrapper = await mountOrders()
    await flushPromises()
    await wrapper.findAll('.order')[0]!.get('.order__cancel').trigger('click')
    await wrapper.findAll('.order')[0]!.get('.order__cancel').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('ask the association')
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

  it('filters the orders by step', async () => {
    fetchMyOrdersMock.mockResolvedValue(orders)
    const wrapper = await mountOrders()
    await flushPromises()

    const chip = (label: string) =>
      wrapper.findAll('.filters button').find((b) => b.text() === label)!

    await chip('Annulées').trigger('click')
    expect(wrapper.findAll('.order')).toHaveLength(1)
    expect(wrapper.get('.order').text()).toContain('Annulée')

    await chip('Retirées').trigger('click')
    expect(wrapper.text()).toContain('Aucune commande dans cette catégorie.')

    await chip('En cours').trigger('click')
    expect(wrapper.get('.order').text()).toContain('Commande n° 42')
  })

  it('shows how each order was paid, or that it was refunded', async () => {
    fetchMyOrdersMock.mockResolvedValue([
      {
        ...orders[0]!,
        payment: { reference: 'pay_abc', brand: 'visa', status: 'PAID', refundedAt: null },
      },
      {
        ...orders[1]!,
        payment: {
          reference: 'pay_def',
          brand: 'mastercard',
          status: 'REFUNDED',
          refundedAt: '2026-12-20T10:00:00.000Z',
        },
      },
    ])
    const wrapper = await mountOrders()
    await flushPromises()

    const payments = wrapper.findAll('.order__payment').map((p) => p.text())
    expect(payments[0]).toBe('Payée par carte Visa · réf. pay_abc')
    expect(payments[1]).toContain('Remboursée le')
    expect(payments[1]).toContain('pay_def')
  })

  it('downloads the invoice of an order', async () => {
    const { saveFile } = await import('@/utils/download')
    const pdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    vi.mocked(fetchInvoice).mockResolvedValue(pdf)
    fetchMyOrdersMock.mockResolvedValue(orders)
    const wrapper = await mountOrders()
    await flushPromises()

    await wrapper
      .get('button[aria-label="Télécharger la facture de la commande n° 42"]')
      .trigger('click')
    await flushPromises()

    expect(fetchInvoice).toHaveBeenCalledWith(42)
    expect(saveFile).toHaveBeenCalledWith(pdf, expect.stringMatching(/^FAC-\d{4}-000042\.pdf$/))
  })

  it('shows the QR code of a ready order, and of no other (#119)', async () => {
    fetchMyOrdersMock.mockResolvedValue([
      { ...orders[0]!, status: 'READY', readyAt: '2026-12-19T09:00:00Z', pickupCode: 'K7M2QX' },
      orders[1]!,
    ])
    const wrapper = await mountOrders()
    await flushPromises()

    const qr = wrapper.findAll('.pickup')
    expect(qr).toHaveLength(1)
    expect(qr[0]!.text()).toContain('K7M 2QX')
  })
})
