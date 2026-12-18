import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { ApiError } from '@/api/http'
import { fetchProduct } from '@/api/products'
import type { Product } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import ProductView from '../ProductView.vue'

vi.mock('@/api/products', () => ({ fetchProduct: vi.fn<typeof fetchProduct>() }))
const fetchProductMock = vi.mocked(fetchProduct)

const sweat: Product = {
  id: 3,
  name: 'Sweat à capuche BDE',
  description: 'Sweat brodé aux couleurs du BDE.',
  price: 35,
  stock: 25,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'catalog', component: { render: () => null } },
    { path: '/cart', name: 'cart', component: { render: () => null } },
  ],
})

function mountView(id = 3) {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(ProductView, { props: { id }, global: { plugins: [pinia, router] } })
}

describe('ProductView', () => {
  // Start the router on a page, otherwise RouterLink warns about an empty location
  beforeAll(() => router.push('/'))

  beforeEach(() => {
    fetchProductMock.mockReset()
    vi.stubGlobal('localStorage', memoryStorage())
  })

  it('loads the product by its id and shows its details', async () => {
    fetchProductMock.mockResolvedValue(sweat)

    const wrapper = mountView(3)
    expect(wrapper.text()).toContain('Chargement du produit')

    await flushPromises()
    expect(fetchProductMock).toHaveBeenCalledWith(3)
    expect(wrapper.get('h1').text()).toBe('Sweat à capuche BDE')
    expect(wrapper.text()).toContain('Sweat brodé aux couleurs du BDE.')
    expect(wrapper.text()).toMatch(/35,00\s€/)
    expect(wrapper.text()).toContain('En stock')
  })

  it('warns when few items are left', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, stock: 3 })

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Plus que 3 en stock')
  })

  it('marks a sold-out product', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, stock: 0 })

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('.detail__stock').text()).toBe('Rupture de stock')
    expect(wrapper.get('.detail__stock').classes()).toContain('detail__stock--out')
  })

  it('shows the first letter when there is no image', async () => {
    fetchProductMock.mockResolvedValue(sweat)

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('.detail__placeholder').text()).toBe('S')
  })

  it('shows a not-found message when the product does not exist', async () => {
    fetchProductMock.mockRejectedValue(new ApiError(404, 'Product not found'))

    const wrapper = mountView(999)
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('Produit introuvable')
  })

  it('shows an error and loads again on retry', async () => {
    fetchProductMock.mockRejectedValueOnce(new ApiError(500, 'Internal server error'))
    fetchProductMock.mockResolvedValueOnce(sweat)

    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Impossible de charger ce produit.')

    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Sweat à capuche BDE')
  })

  it('loads the new product when the id changes', async () => {
    fetchProductMock.mockResolvedValueOnce(sweat)
    fetchProductMock.mockResolvedValueOnce({ ...sweat, id: 4, name: 'Mug UPPA' })

    const wrapper = mountView(3)
    await flushPromises()
    await wrapper.setProps({ id: 4 })
    await flushPromises()

    expect(fetchProductMock).toHaveBeenLastCalledWith(4)
    expect(wrapper.get('h1').text()).toBe('Mug UPPA')
  })

  it('adds the product to the cart', async () => {
    fetchProductMock.mockResolvedValue(sweat)
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('button').trigger('click')

    expect(useCartStore().quantityOf(sweat.id)).toBe(1)
    expect(wrapper.text()).toContain('Ajouté au panier.')
    expect(wrapper.text()).toContain('1 dans votre panier')
  })

  it('stops at the stock', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, stock: 1 })
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('button').trigger('click')

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })

  it('disables the button for a sold-out product', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, stock: 0 })
    const wrapper = mountView()
    await flushPromises()

    const button = wrapper.get('button')
    expect(button.text()).toBe('Indisponible')
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('hides the button from admins', async () => {
    fetchProductMock.mockResolvedValue(sweat)
    const wrapper = mountView()
    const auth = useAuthStore()
    auth.token = 'token'
    auth.user = { id: 9, email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'ADMIN' }
    await flushPromises()

    expect(wrapper.find('button').exists()).toBe(false)
  })
})
