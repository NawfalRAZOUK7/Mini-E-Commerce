import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { ApiError } from '@/api/http'
import { fetchProduct, fetchProducts } from '@/api/products'
import type { Product } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { addStockAlert, fetchFavorites, fetchStockAlerts, removeStockAlert } from '@/api/favorites'
import ProductView from '../ProductView.vue'

vi.mock('@/api/favorites', () => ({
  fetchFavorites: vi.fn<typeof fetchFavorites>().mockResolvedValue([]),
  fetchStockAlerts: vi.fn<typeof fetchStockAlerts>().mockResolvedValue([]),
  addFavorite: vi.fn<() => Promise<void>>(),
  removeFavorite: vi.fn<() => Promise<void>>(),
  addStockAlert: vi.fn<typeof addStockAlert>(),
  removeStockAlert: vi.fn<typeof removeStockAlert>(),
}))

vi.mock('@/api/products', () => ({
  fetchProduct: vi.fn<typeof fetchProduct>(),
  fetchProducts: vi.fn<typeof fetchProducts>(),
}))
const fetchProductMock = vi.mocked(fetchProduct)
const fetchProductsMock = vi.mocked(fetchProducts)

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
    { path: '/products/:id', name: 'product', component: { render: () => null } },
    { path: '/associations/:slug', name: 'association', component: { render: () => null } },
    { path: '/login', name: 'login', component: { render: () => null } },
  ],
})

function mountView(id = 3) {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(ProductView, { props: { id }, global: { plugins: [pinia, router] } })
}

function addButton(wrapper: ReturnType<typeof mountView>) {
  return wrapper.get('.detail__add')
}

describe('ProductView', () => {
  // Start the router on a page, otherwise RouterLink warns about an empty location
  beforeAll(() => router.push('/'))

  beforeEach(() => {
    fetchProductMock.mockReset()
    fetchProductsMock.mockReset().mockResolvedValue([])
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

    expect(wrapper.get('.detail__stock').text()).toContain('Rupture de stock')
    expect(wrapper.get('.detail__stock').classes()).toContain('detail__stock--out')
  })

  it('shows an illustration when there is no image', async () => {
    fetchProductMock.mockResolvedValue(sweat)

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.detail__media img').exists()).toBe(false)
    expect(wrapper.find('.detail__art svg').exists()).toBe(true)
  })

  it('shows other products of the same association', async () => {
    fetchProductMock.mockResolvedValue(sweat)
    fetchProductsMock.mockResolvedValue([sweat, { ...sweat, id: 5, name: 'Mug UPPA' }])

    const wrapper = mountView()
    await flushPromises()

    expect(fetchProductsMock).toHaveBeenCalledWith('bde-sciences')
    expect(wrapper.get('.related').text()).toContain('Mug UPPA')
    expect(wrapper.get('.related').text()).not.toContain('Sweat à capuche BDE')
  })

  it('still shows the product when the related products cannot be loaded', async () => {
    fetchProductMock.mockResolvedValue(sweat)
    fetchProductsMock.mockRejectedValue(new ApiError(500, 'Internal server error'))

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Sweat à capuche BDE')
    expect(wrapper.find('.related').exists()).toBe(false)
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

    await addButton(wrapper).trigger('click')

    expect(useCartStore().quantityOf(sweat.id)).toBe(1)
    expect(wrapper.text()).toContain('Ajouté au panier.')
    expect(wrapper.text()).toContain('1 dans votre panier')
  })

  it('adds the chosen quantity', async () => {
    fetchProductMock.mockResolvedValue(sweat)
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[aria-label="Ajouter un"]').trigger('click')
    await wrapper.get('[aria-label="Ajouter un"]').trigger('click')
    await addButton(wrapper).trigger('click')

    expect(useCartStore().quantityOf(sweat.id)).toBe(3)
  })

  it('stops at the stock', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, stock: 1 })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('[aria-label="Ajouter un"]').attributes('disabled')).toBeDefined()
    await addButton(wrapper).trigger('click')

    expect(addButton(wrapper).attributes('disabled')).toBeDefined()
  })

  it('disables the button for a sold-out product', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, stock: 0 })
    const wrapper = mountView()
    await flushPromises()

    const button = addButton(wrapper)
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

  describe('sizes (#118)', () => {
    const sized: Product = {
      ...sweat,
      stock: 6,
      variants: [
        { id: 11, label: 'M', priceDelta: 0, stock: 4 },
        { id: 12, label: 'XL', priceDelta: 2.5, stock: 2 },
        { id: 13, label: 'XXL', priceDelta: 2.5, stock: 0 },
      ],
    }

    function chip(wrapper: ReturnType<typeof mountView>, label: string) {
      return wrapper.findAll('.variants button').find((b) => b.text() === label)!
    }

    it('asks for a size before adding to the cart', async () => {
      fetchProductMock.mockResolvedValue(sized)
      const wrapper = mountView()
      await flushPromises()

      expect(wrapper.text()).toMatch(/Dès 35,00\s€/)
      expect(addButton(wrapper).text()).toBe('Choisissez une taille')
      expect(addButton(wrapper).attributes('disabled')).toBeDefined()
      expect(chip(wrapper, 'XXL').attributes('disabled')).toBeDefined()
    })

    it('adds the chosen size at its price, within its stock', async () => {
      fetchProductMock.mockResolvedValue(sized)
      const wrapper = mountView()
      await flushPromises()

      await chip(wrapper, 'XL').trigger('click')
      expect(wrapper.text()).toMatch(/37,50\s€/)
      expect(wrapper.text()).toContain('Plus que 2 en stock')
      expect(wrapper.get('.variants legend').text()).toContain('XL')

      await addButton(wrapper).trigger('click')

      const cart = useCartStore()
      expect(cart.items).toEqual([
        expect.objectContaining({ productId: 3, variantId: 12, variantLabel: 'XL', price: 37.5 }),
      ])
    })

    it('chooses the only size by itself', async () => {
      fetchProductMock.mockResolvedValue({ ...sized, variants: [sized.variants![0]!] })
      const wrapper = mountView()
      await flushPromises()

      expect(addButton(wrapper).text()).toBe('Ajouter au panier')
    })
  })

  it('links the association to its page (#121)', async () => {
    fetchProductMock.mockResolvedValue(sweat)
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('a.asso').attributes('href')).toBe('/associations/bde-sciences')
  })

  it('links the category to the filtered catalog (#122)', async () => {
    fetchProductMock.mockResolvedValue({
      ...sweat,
      category: { id: 1, name: 'Vêtements', slug: 'vetements' },
    })
    const wrapper = mountView()
    await flushPromises()

    const link = wrapper.get('a.category')
    expect(link.text()).toBe('Vêtements')
    expect(link.attributes('href')).toBe('/?category=vetements')
  })

  it('shows no category link for a product without one', async () => {
    fetchProductMock.mockResolvedValue({ ...sweat, category: null })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('a.category').exists()).toBe(false)
  })

  describe('ticket (#123)', () => {
    const gala = (startsAt: string) => ({
      ...sweat,
      type: 'TICKET' as const,
      event: { startsAt, place: 'Casino de Biarritz' },
    })

    it('shows the event and the seats left', async () => {
      fetchProductMock.mockResolvedValue({ ...gala('2099-06-12T18:30:00.000Z'), stock: 3 })
      const wrapper = mountView()
      await flushPromises()

      expect(wrapper.get('.detail__event').text()).toContain('Casino de Biarritz')
      expect(wrapper.get('.detail__stock').text()).toContain('Plus que 3 places')
      expect(wrapper.text()).toContain('Prendre un billet')
    })

    it('cannot be bought once the event has started', async () => {
      fetchProductMock.mockResolvedValue(gala('2020-01-01T18:00:00.000Z'))
      const wrapper = mountView()
      await flushPromises()

      expect(wrapper.get('.detail__stock').text()).toContain('Événement passé')
      const button = wrapper.findAll('button').find((b) => b.text() === 'Événement passé')!
      expect(button.attributes('disabled')).toBeDefined()
    })
  })

  describe('back in stock (#125) and heart (#88)', () => {
    function asCustomer() {
      const auth = useAuthStore()
      auth.token = 'token'
      auth.user = { id: 7, email: 'a@b.c', firstName: 'A', lastName: 'B', role: 'CUSTOMER' }
    }

    it('lets a visitor log in to be told', async () => {
      fetchProductMock.mockResolvedValue({ ...sweat, stock: 0 })
      const wrapper = mountView()
      await flushPromises()

      expect(wrapper.get('.wait a').attributes('href')).toBe('/login?redirect=/products/3')
      expect(wrapper.find('.fav').exists()).toBe(false)
    })

    it('lets a customer ask for an email, and cancel it', async () => {
      fetchProductMock.mockResolvedValue({ ...sweat, stock: 0 })
      vi.mocked(addStockAlert).mockResolvedValue()
      vi.mocked(removeStockAlert).mockResolvedValue()
      const wrapper = mountView()
      asCustomer()
      await flushPromises()

      const ask = wrapper
        .findAll('.wait button')
        .find((b) => b.text() === 'Me prévenir de son retour')!
      await ask.trigger('click')
      await flushPromises()
      expect(addStockAlert).toHaveBeenCalledWith(3)
      expect(wrapper.get('.wait [role="status"]').text()).toContain('Tu recevras un email')

      await wrapper.get('.wait__link').trigger('click')
      await flushPromises()
      expect(removeStockAlert).toHaveBeenCalledWith(3)
      expect(wrapper.find('.fav').exists()).toBe(true)
    })

    it('offers nothing to wait for while in stock', async () => {
      fetchProductMock.mockResolvedValue(sweat)
      const wrapper = mountView()
      asCustomer()
      await flushPromises()
      expect(wrapper.find('.wait').exists()).toBe(false)
    })
  })
})
