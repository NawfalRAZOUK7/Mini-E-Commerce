import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import { createProduct, deleteProduct, updateProduct } from '@/api/admin'
import { fetchAssociations } from '@/api/associations'
import { fetchProducts } from '@/api/products'
import type { Association, Product } from '@/api/types'
import AdminProductsView from '../AdminProductsView.vue'

vi.mock('@/api/products', () => ({ fetchProducts: vi.fn<typeof fetchProducts>() }))
vi.mock('@/api/associations', () => ({
  fetchAssociations: vi.fn<typeof fetchAssociations>(),
}))
vi.mock('@/api/admin', () => ({
  createProduct: vi.fn<typeof createProduct>(),
  updateProduct: vi.fn<typeof updateProduct>(),
  deleteProduct: vi.fn<typeof deleteProduct>(),
}))

const mug: Product = {
  id: 1,
  name: 'Mug UPPA',
  description: null,
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}
const tshirt: Product = { ...mug, id: 2, name: 'T-shirt BDE', price: 15, stock: 2 }

const associations: Association[] = [
  {
    id: 1,
    name: 'BDE Sciences',
    slug: 'bde-sciences',
    initials: 'BDE',
    description: null,
    pickupLocation: null,
  },
  {
    id: 2,
    name: 'BDS Anglet',
    slug: 'bds-anglet',
    initials: 'BDS',
    description: null,
    pickupLocation: null,
  },
]

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const button = wrapper.findAll('button').find((b) => b.text() === text)
  if (!button) throw new Error(`No button "${text}"`)
  return button
}

describe('AdminProductsView', () => {
  beforeEach(() => {
    vi.mocked(fetchProducts).mockReset().mockResolvedValue([mug, tshirt])
    vi.mocked(fetchAssociations).mockReset().mockResolvedValue(associations)
    vi.mocked(createProduct).mockReset()
    vi.mocked(updateProduct).mockReset()
    vi.mocked(deleteProduct).mockReset()
  })

  it('lists the products and flags the low stock', async () => {
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[1]?.text()).toContain('T-shirt BDE')
    expect(rows[1]?.find('.low').text()).toBe('2')
  })

  it('creates a product and reloads the list', async () => {
    vi.mocked(createProduct).mockResolvedValue({ ...mug, id: 3, name: 'Gourde' })
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    await buttonByText(wrapper, 'Nouveau produit').trigger('click')
    await wrapper.get('[name="associationId"]').setValue('2')
    await wrapper.get('[name="name"]').setValue('Gourde')
    await wrapper.get('[name="price"]').setValue('18')
    await wrapper.get('[name="stock"]').setValue('30')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(createProduct).toHaveBeenCalledWith({
      name: 'Gourde',
      description: null,
      price: 18,
      stock: 30,
      imageUrl: null,
      associationId: 2,
    })
    expect(wrapper.text()).toContain('« Gourde » a été ajouté.')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(fetchProducts).toHaveBeenCalledTimes(2)
  })

  it('edits a product', async () => {
    vi.mocked(updateProduct).mockResolvedValue({ ...mug, stock: 10 })
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    await wrapper.findAll('tbody tr')[0]?.get('button').trigger('click')
    await wrapper.get('[name="stock"]').setValue('10')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(updateProduct).toHaveBeenCalledWith(1, expect.objectContaining({ stock: 10 }))
    expect(wrapper.text()).toContain('« Mug UPPA » a été modifié.')
  })

  it('asks for a confirmation before deleting', async () => {
    vi.mocked(deleteProduct).mockResolvedValue()
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    await wrapper.get('button[aria-label="Supprimer Mug UPPA"]').trigger('click')
    expect(deleteProduct).not.toHaveBeenCalled()

    await wrapper.get('button[aria-label="Confirmer la suppression de Mug UPPA"]').trigger('click')
    await flushPromises()

    expect(deleteProduct).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('« Mug UPPA » a été retiré du catalogue.')
  })
})
