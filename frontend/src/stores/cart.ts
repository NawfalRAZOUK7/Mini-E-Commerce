import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import type { AssociationSummary, Product, Variant } from '@/api/types'

/** The cart is local (US3): it lives in the browser, not on the server. */
const STORAGE_KEY = 'mini-ecommerce.cart'

/** The API accepts at most 100 of each product in one order (CreateOrderDto). */
export const MAX_QUANTITY_PER_PRODUCT = 100

export interface CartItem {
  productId: number
  name: string
  /** Price when the product was added; the server uses the current one at checkout. */
  price: number
  imageUrl: string | null
  stock: number
  quantity: number
  /** Seller of the product; missing in carts saved before associations existed. */
  association?: AssociationSummary
  /** #118: the size or colour chosen; missing or null for a product without variants. */
  variantId?: number | null
  variantLabel?: string | null
}

/** Two sizes of a product are two lines of the cart. */
export function lineKey(item: Pick<CartItem, 'productId' | 'variantId'>): string {
  return `${item.productId}:${item.variantId ?? ''}`
}

/** Lines of the cart grouped by association: each group becomes one order at checkout. */
export interface CartGroup {
  key: string
  name: string
  items: CartItem[]
  subtotal: number
}

export function groupByAssociation(items: CartItem[]): CartGroup[] {
  const groups = new Map<string, CartGroup>()
  for (const item of items) {
    const key = item.association?.slug ?? 'unknown'
    const group = groups.get(key) ?? {
      key,
      name: item.association?.name ?? 'Association',
      items: [],
      subtotal: 0,
    }
    group.items.push(item)
    // Cents, like the cart total
    group.subtotal =
      (Math.round(group.subtotal * 100) + Math.round(item.price * 100) * item.quantity) / 100
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** Highest quantity allowed for one line: the stock, capped by the API limit. */
export function maxQuantity(item: Pick<CartItem, 'stock'>): number {
  return Math.min(item.stock, MAX_QUANTITY_PER_PRODUCT)
}

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as CartItem[]) : []
  } catch {
    // Storage disabled or corrupted value: start with an empty cart
    return []
  }
}

function writeCart(items: CartItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Storage disabled: the cart only lasts until the page is closed
  }
}

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>(readCart())

  const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))
  // Sum in cents to avoid floating-point errors (0.1 + 0.2)
  const total = computed(
    () =>
      items.value.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) /
      100,
  )
  const isEmpty = computed(() => items.value.length === 0)

  function find(productId: number, variantId: number | null = null): CartItem | undefined {
    const key = lineKey({ productId, variantId })
    return items.value.find((item) => lineKey(item) === key)
  }

  function quantityOf(productId: number, variantId: number | null = null): number {
    return find(productId, variantId)?.quantity ?? 0
  }

  /**
   * Adds a product, or one of its sizes (#118: its own price and stock).
   * Returns false when nothing could be added (stock or limit reached).
   */
  function add(product: Product, quantity = 1, variant: Variant | null = null): boolean {
    const existing = find(product.id, variant?.id ?? null)
    const stock = variant ? variant.stock : product.stock
    const current = existing?.quantity ?? 0
    const next = Math.min(current + quantity, maxQuantity({ stock }))
    if (next <= current) return false

    const line: CartItem = {
      productId: product.id,
      name: product.name,
      // Cents: 15 + 2.5 is exactly 17.5
      price: (Math.round(product.price * 100) + Math.round((variant?.priceDelta ?? 0) * 100)) / 100,
      imageUrl: product.imageUrl,
      stock,
      quantity: next,
      association: product.association,
      variantId: variant?.id ?? null,
      variantLabel: variant?.label ?? null,
    }
    if (existing) Object.assign(existing, line)
    else items.value.push(line)
    return true
  }

  /** Sets the quantity of a line, kept between 1 and the maximum; 0 or less removes it. */
  function setQuantity(productId: number, quantity: number, variantId: number | null = null): void {
    const item = find(productId, variantId)
    if (!item || !Number.isFinite(quantity)) return
    if (quantity < 1) {
      remove(productId, variantId)
      return
    }
    item.quantity = Math.min(Math.floor(quantity), maxQuantity(item))
  }

  function remove(productId: number, variantId: number | null = null): void {
    const key = lineKey({ productId, variantId })
    items.value = items.value.filter((item) => lineKey(item) !== key)
  }

  function clear(): void {
    items.value = []
  }

  /** Body of POST /api/orders: only ids and quantities, the server sets the prices. */
  function toOrderItems(): { productId: number; variantId?: number; quantity: number }[] {
    return items.value.map(({ productId, variantId, quantity }) =>
      variantId ? { productId, variantId, quantity } : { productId, quantity },
    )
  }

  watch(items, writeCart, { deep: true })

  return {
    items,
    count,
    total,
    isEmpty,
    quantityOf,
    add,
    setQuantity,
    remove,
    clear,
    toOrderItems,
  }
})
