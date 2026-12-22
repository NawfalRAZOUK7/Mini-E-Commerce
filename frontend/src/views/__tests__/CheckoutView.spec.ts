import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { ApiError } from '@/api/http'
import { placeOrder } from '@/api/orders'
import type { Order, Product } from '@/api/types'
import { useCartStore } from '@/stores/cart'
import CheckoutView from '../CheckoutView.vue'

vi.mock('@/api/orders', () => ({ placeOrder: vi.fn<typeof placeOrder>() }))
const placeOrderMock = vi.mocked(placeOrder)

const mug: Product = {
  id: 1,
  name: 'Mug UPPA',
  description: null,
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}

const gourde: Product = {
  ...mug,
  id: 2,
  name: 'Gourde inox',
  price: 18,
  association: { id: 2, name: 'BDS Anglet', slug: 'bds-anglet', initials: 'BDS' },
}

const order: Order = {
  id: 42,
  status: 'CONFIRMED',
  totalAmount: 16,
  createdAt: '2026-12-18T10:00:00.000Z',
  readyAt: null,
  pickedUpAt: null,
  cancelledAt: null,
  payment: null,
  association: { ...mug.association, pickupLocation: 'Local du BDE' },
  items: [{ productId: 1, name: 'Mug UPPA', quantity: 2, unitPrice: 8 }],
}

async function mountCheckout() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const Empty = { render: () => null }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'catalog', component: Empty },
      { path: '/cart', name: 'cart', component: Empty },
      { path: '/checkout', name: 'checkout', component: Empty },
      { path: '/orders', name: 'orders', component: Empty },
    ],
  })
  await router.push('/checkout')
  const cart = useCartStore()
  return {
    cart,
    router,
    mountView: () => mount(CheckoutView, { global: { plugins: [pinia, router] } }),
  }
}

function confirmButton(wrapper: ReturnType<typeof mount>) {
  return wrapper.get('.payment__confirm')
}

/** Types a test card and submits the payment form. */
async function pay(wrapper: ReturnType<typeof mount>, number = '4242 4242 4242 4242') {
  await wrapper.get('input[name="cardNumber"]').setValue(number)
  await wrapper.get('input[name="cardExpiry"]').setValue('12/30')
  await wrapper.get('input[name="cardCvc"]').setValue('123')
  await wrapper.get('form.card').trigger('submit')
  await flushPromises()
}

describe('CheckoutView', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    placeOrderMock.mockReset()
  })

  it('has nothing to order with an empty cart', async () => {
    const { mountView } = await mountCheckout()

    expect(mountView().text()).toContain('Ton panier est vide')
  })

  it('shows the recap and the simulated payment notice', async () => {
    const { cart, mountView } = await mountCheckout()
    cart.add(mug, 2)

    const wrapper = mountView()

    expect(wrapper.text()).toContain('2 × Mug UPPA')
    expect(wrapper.text()).toContain('Paiement simulé')
    expect(confirmButton(wrapper).text()).toMatch(/^Payer 16,00\s€$/)
    expect(wrapper.get('.payment__total').text()).toMatch(/16,00\s€/)
  })

  it('places the order, empties the cart and shows the orders', async () => {
    const { cart, router, mountView } = await mountCheckout()
    cart.add(mug, 2)
    placeOrderMock.mockResolvedValue([order])
    const wrapper = mountView()

    await pay(wrapper)

    expect(placeOrderMock).toHaveBeenCalledWith([{ productId: 1, quantity: 2 }], 'tok_visa')
    expect(cart.isEmpty).toBe(true)
    expect(router.currentRoute.value.fullPath).toBe('/orders?placed=42')
  })

  it('announces one order per association and shows them all after checkout', async () => {
    const { cart, router, mountView } = await mountCheckout()
    cart.add(mug, 2)
    cart.add(gourde, 1)
    placeOrderMock.mockResolvedValue([order, { ...order, id: 43 }])
    const wrapper = mountView()

    expect(wrapper.text()).toContain('tu recevras 2 commandes')
    const heads = wrapper.findAll('.order__head')
    expect(heads.map((h) => h.find('span').text())).toEqual([
      'Commande · BDE Sciences',
      'Commande · BDS Anglet',
    ])
    expect(heads[1]?.text()).toMatch(/18,00\s€/)

    await pay(wrapper)

    expect(router.currentRoute.value.fullPath).toBe('/orders?placed=42,43')
  })

  it('keeps the cart and explains when the stock is too low', async () => {
    const { cart, router, mountView } = await mountCheckout()
    cart.add(mug, 2)
    placeOrderMock.mockRejectedValue(new ApiError(409, 'Not enough stock for "Mug UPPA".'))
    const wrapper = mountView()

    await pay(wrapper)

    expect(wrapper.get('[role="alert"]').text()).toContain('Not enough stock')
    expect(wrapper.get('[role="alert"]').text()).toContain('Modifiez votre panier')
    expect(cart.isEmpty).toBe(false)
    expect(router.currentRoute.value.name).toBe('checkout')
  })

  it('fills a test card in one click', async () => {
    const { cart, mountView } = await mountCheckout()
    cart.add(mug, 1)
    placeOrderMock.mockResolvedValue([order])
    const wrapper = mountView()

    await wrapper.findAll('.tests__card')[1]!.trigger('click')
    await wrapper.get('form.card').trigger('submit')
    await flushPromises()

    expect(placeOrderMock).toHaveBeenCalledWith([{ productId: 1, quantity: 1 }], 'tok_mastercard')
  })

  it('never calls the API with an invalid card', async () => {
    const { cart, mountView } = await mountCheckout()
    cart.add(mug, 1)
    const wrapper = mountView()

    await pay(wrapper, '4242 4242 4242 4241')

    expect(placeOrderMock).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toBe('Numéro de carte invalide.')
  })

  it('keeps the cart when the card is declined', async () => {
    const { cart, router, mountView } = await mountCheckout()
    cart.add(mug, 1)
    placeOrderMock.mockRejectedValue(new ApiError(402, 'The card was declined'))
    const wrapper = mountView()

    await pay(wrapper, '4000 0000 0000 0002')

    expect(placeOrderMock).toHaveBeenCalledWith([{ productId: 1, quantity: 1 }], 'tok_declined')
    expect(wrapper.get('[role="alert"]').text()).toBe('Paiement refusé : la carte a été refusée.')
    expect(cart.isEmpty).toBe(false)
    expect(router.currentRoute.value.name).toBe('checkout')
  })
})
