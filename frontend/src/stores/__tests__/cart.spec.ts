import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

import { memoryStorage } from '@/__tests__/memoryStorage'
import type { Product } from '@/api/types'
import {
  type CartItem,
  groupByAssociation,
  lineKey,
  MAX_QUANTITY_PER_PRODUCT,
  useCartStore,
} from '../cart'

const STORAGE_KEY = 'mini-ecommerce.cart'

const mug: Product = {
  id: 1,
  name: 'Mug UPPA',
  description: null,
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}
const tshirt: Product = { ...mug, id: 2, name: 'T-shirt BDE', price: 15, stock: 3 }

describe('cart store', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    setActivePinia(createPinia())
  })

  it('starts empty', () => {
    const cart = useCartStore()

    expect(cart.isEmpty).toBe(true)
    expect(cart.count).toBe(0)
    expect(cart.total).toBe(0)
  })

  it('adds products and adds up the same product on one line', () => {
    const cart = useCartStore()

    cart.add(mug)
    cart.add(mug, 2)
    cart.add(tshirt)

    expect(cart.items).toHaveLength(2)
    expect(cart.quantityOf(mug.id)).toBe(3)
    expect(cart.count).toBe(4)
    expect(cart.total).toBe(39)
  })

  it('never goes beyond the stock', () => {
    const cart = useCartStore()

    expect(cart.add(tshirt, 2)).toBe(true)
    expect(cart.add(tshirt, 5)).toBe(true)
    expect(cart.quantityOf(tshirt.id)).toBe(3)
    expect(cart.add(tshirt)).toBe(false)
  })

  it('never goes beyond the API limit per product', () => {
    const cart = useCartStore()

    cart.add({ ...mug, stock: 500 }, 250)

    expect(cart.quantityOf(mug.id)).toBe(MAX_QUANTITY_PER_PRODUCT)
  })

  it('refuses a sold-out product', () => {
    const cart = useCartStore()

    expect(cart.add({ ...mug, stock: 0 })).toBe(false)
    expect(cart.isEmpty).toBe(true)
  })

  it('changes a quantity within the limits, and removes the line at 0', () => {
    const cart = useCartStore()
    cart.add(tshirt)

    cart.setQuantity(tshirt.id, 2)
    expect(cart.quantityOf(tshirt.id)).toBe(2)

    cart.setQuantity(tshirt.id, 10)
    expect(cart.quantityOf(tshirt.id)).toBe(3)

    cart.setQuantity(tshirt.id, Number.NaN)
    expect(cart.quantityOf(tshirt.id)).toBe(3)

    cart.setQuantity(tshirt.id, 0)
    expect(cart.isEmpty).toBe(true)
  })

  it('adds prices without floating-point errors', () => {
    const cart = useCartStore()

    cart.add({ ...mug, price: 0.1 })
    cart.add({ ...tshirt, price: 0.2 })

    expect(cart.total).toBe(0.3)
  })

  it('removes a line and empties the cart', () => {
    const cart = useCartStore()
    cart.add(mug)
    cart.add(tshirt)

    cart.remove(mug.id)
    expect(cart.items.map((item) => item.productId)).toEqual([tshirt.id])

    cart.clear()
    expect(cart.isEmpty).toBe(true)
  })

  it('gives the order body with ids and quantities only', () => {
    const cart = useCartStore()
    cart.add(mug, 2)
    cart.add(tshirt)

    expect(cart.toOrderItems()).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 1 },
    ])
  })

  it('saves the cart and restores it after a reload', async () => {
    useCartStore().add(mug, 2)
    await nextTick()

    setActivePinia(createPinia())
    const restored = useCartStore()

    expect(restored.quantityOf(mug.id)).toBe(2)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toHaveLength(1)
  })

  it('ignores a corrupted saved cart', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')

    expect(useCartStore().isEmpty).toBe(true)
  })
})

describe('groupByAssociation', () => {
  const line = (overrides: Partial<CartItem>): CartItem => ({
    productId: 1,
    name: 'Mug UPPA',
    price: 8,
    imageUrl: null,
    stock: 60,
    quantity: 1,
    association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
    ...overrides,
  })

  it('makes one group per association, in the cart order, with its subtotal', () => {
    const bds = { id: 2, name: 'BDS Anglet', slug: 'bds-anglet', initials: 'BDS' }
    const groups = groupByAssociation([
      line({ productId: 3, name: 'Gourde', price: 18, association: bds }),
      line({ productId: 1, price: 0.1, quantity: 1 }),
      line({ productId: 2, price: 0.2, quantity: 1 }),
    ])

    expect(groups.map((group) => group.name)).toEqual(['BDS Anglet', 'BDE Sciences'])
    expect(groups[1]?.items).toHaveLength(2)
    expect(groups[1]?.subtotal).toBe(0.3)
  })

  it('keeps the lines saved before associations existed', () => {
    const groups = groupByAssociation([line({ association: undefined })])

    expect(groups).toEqual([
      expect.objectContaining({ key: 'unknown', name: 'Association', subtotal: 8 }),
    ])
  })

  it('remembers the association of an added product', () => {
    setActivePinia(createPinia())
    vi.stubGlobal('localStorage', memoryStorage())
    const cart = useCartStore()

    cart.add(mug)

    expect(cart.items[0]?.association?.slug).toBe('bde-sciences')
  })
})

describe('cart store: sizes (#118)', () => {
  const sweat: Product = {
    ...mug,
    id: 3,
    name: 'Sweat BDE',
    price: 35,
    stock: 6,
    variants: [
      { id: 11, label: 'M', priceDelta: 0, stock: 4 },
      { id: 12, label: 'XL', priceDelta: 2.5, stock: 2 },
    ],
  }
  const [m, xl] = sweat.variants!

  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    setActivePinia(createPinia())
  })

  it('keeps two sizes of a product on two lines, each at its own price', () => {
    const cart = useCartStore()

    cart.add(sweat, 1, m!)
    cart.add(sweat, 1, xl!)
    cart.add(sweat, 1, m!)

    expect(cart.items.map((i) => [i.variantLabel, i.quantity, i.price])).toEqual([
      ['M', 2, 35],
      ['XL', 1, 37.5],
    ])
    expect(cart.total).toBe(107.5)
    expect(cart.quantityOf(3, 11)).toBe(2)
    expect(cart.quantityOf(3)).toBe(0)
  })

  it('stops at the stock of the size', () => {
    const cart = useCartStore()

    expect(cart.add(sweat, 5, xl!)).toBe(true)
    expect(cart.quantityOf(3, 12)).toBe(2)
    expect(cart.add(sweat, 1, xl!)).toBe(false)
  })

  it('changes and removes one size without touching the other', () => {
    const cart = useCartStore()
    cart.add(sweat, 1, m!)
    cart.add(sweat, 1, xl!)

    cart.setQuantity(3, 3, 11)
    cart.remove(3, 12)

    expect(cart.items).toHaveLength(1)
    expect(cart.items[0]).toMatchObject({ variantId: 11, quantity: 3 })
  })

  it('sends the size with the order, and nothing more for other products', () => {
    const cart = useCartStore()
    cart.add(sweat, 2, xl!)
    cart.add(mug)

    expect(cart.toOrderItems()).toEqual([
      { productId: 3, variantId: 12, quantity: 2 },
      { productId: 1, quantity: 1 },
    ])
  })

  it('gives each line a key made of the product and the size', () => {
    expect(lineKey({ productId: 3, variantId: 12 })).toBe('3:12')
    expect(lineKey({ productId: 1 })).toBe('1:')
  })
})
