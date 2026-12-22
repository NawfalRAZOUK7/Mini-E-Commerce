import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import {
  createProduct,
  deleteProduct,
  fetchManagedProducts,
  reactivateProduct,
  updateProduct,
  uploadProductImage,
} from '@/api/admin'
import { ApiError } from '@/api/http'
import { fetchAssociations } from '@/api/associations'
import type { Association, ManagedProduct } from '@/api/types'
import AdminProductsView from '../AdminProductsView.vue'

vi.mock('@/api/associations', () => ({
  fetchAssociations: vi.fn<typeof fetchAssociations>(),
}))
vi.mock('@/api/admin', () => ({
  fetchManagedProducts: vi.fn<typeof fetchManagedProducts>(),
  createProduct: vi.fn<typeof createProduct>(),
  updateProduct: vi.fn<typeof updateProduct>(),
  deleteProduct: vi.fn<typeof deleteProduct>(),
  reactivateProduct: vi.fn<typeof reactivateProduct>(),
  uploadProductImage: vi.fn<typeof uploadProductImage>(),
}))

const mug: ManagedProduct = {
  id: 1,
  name: 'Mug UPPA',
  description: null,
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
  isActive: true,
}
const tshirt: ManagedProduct = { ...mug, id: 2, name: 'T-shirt BDE', price: 15, stock: 2 }
const oldCap: ManagedProduct = { ...mug, id: 4, name: 'Casquette 2025', isActive: false }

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
    vi.mocked(fetchManagedProducts).mockReset().mockResolvedValue([mug, tshirt])
    vi.mocked(fetchAssociations).mockReset().mockResolvedValue(associations)
    vi.mocked(createProduct).mockReset()
    vi.mocked(updateProduct).mockReset()
    vi.mocked(uploadProductImage).mockReset()
    vi.mocked(deleteProduct).mockReset()
    vi.mocked(reactivateProduct).mockReset()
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
    expect(fetchManagedProducts).toHaveBeenCalledTimes(2)
    expect(uploadProductImage).not.toHaveBeenCalled()
  })

  describe('photo (#82)', () => {
    const photo = new File([new Uint8Array(10)], 'mug.png', { type: 'image/png' })

    async function editWithPhoto() {
      URL.createObjectURL = vi.fn<typeof URL.createObjectURL>(() => 'blob:preview')
      URL.revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>()
      vi.mocked(updateProduct).mockResolvedValue(mug)
      const wrapper = mount(AdminProductsView)
      await flushPromises()
      await wrapper.findAll('tbody tr')[0]?.get('button').trigger('click')
      const input = wrapper.get('[name="image"]')
      Object.defineProperty(input.element, 'files', { value: [photo] })
      await input.trigger('change')
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      return wrapper
    }

    it('uploads the photo once the product is saved', async () => {
      vi.mocked(uploadProductImage).mockResolvedValue(mug)

      const wrapper = await editWithPhoto()

      expect(uploadProductImage).toHaveBeenCalledWith(1, photo)
      expect(wrapper.text()).toContain('« Mug UPPA » a été modifié.')
    })

    it('says when the product is saved but not its photo', async () => {
      vi.mocked(uploadProductImage).mockRejectedValue(
        new ApiError(400, 'Le fichier doit être une image JPEG, PNG ou WebP.'),
      )

      const wrapper = await editWithPhoto()

      expect(wrapper.text()).toContain('« Mug UPPA » est enregistré, mais pas sa photo')
      expect(wrapper.find('form').exists()).toBe(false)
    })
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

  it('shows the association of each product to the admin', async () => {
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Gestion des produits')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toContain('Association')
  })

  it('lists the removed products apart and puts one back on sale', async () => {
    vi.mocked(fetchManagedProducts).mockResolvedValue([mug, oldCap])
    vi.mocked(reactivateProduct).mockResolvedValue(oldCap)
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
    expect(wrapper.get('.removed').text()).toContain('Casquette 2025')

    await wrapper.get('button[aria-label="Remettre en vente Casquette 2025"]').trigger('click')
    await flushPromises()

    expect(reactivateProduct).toHaveBeenCalledWith(4)
    expect(wrapper.text()).toContain('« Casquette 2025 » est de nouveau en vente.')
  })

  describe('manager page', () => {
    it('shows the association in the title and no association column', async () => {
      const wrapper = mount(AdminProductsView, { props: { associationId: 1 } })
      await flushPromises()

      expect(wrapper.get('h1').text()).toBe('Produits de BDE Sciences')
      expect(wrapper.findAll('thead th').map((th) => th.text())).not.toContain('Association')
    })

    it('creates a product for the own association without asking for it', async () => {
      vi.mocked(createProduct).mockResolvedValue({ ...mug, id: 3, name: 'Gourde' })
      const wrapper = mount(AdminProductsView, { props: { associationId: 1 } })
      await flushPromises()

      await buttonByText(wrapper, 'Nouveau produit').trigger('click')
      const options = wrapper.findAll('[name="associationId"] option:not([disabled])')
      expect(options.map((o) => o.text())).toEqual(['BDE Sciences'])

      await wrapper.get('[name="name"]').setValue('Gourde')
      await wrapper.get('[name="price"]').setValue('18')
      await wrapper.get('[name="stock"]').setValue('30')
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ associationId: 1 }))
    })

    it('says when the association has no product yet', async () => {
      vi.mocked(fetchManagedProducts).mockResolvedValue([])
      const wrapper = mount(AdminProductsView, { props: { associationId: 1 } })
      await flushPromises()

      expect(wrapper.text()).toContain('Ton association n’a encore aucun produit en vente.')
    })
  })

  it('warns about the products to restock, the emptiest first', async () => {
    vi.mocked(fetchManagedProducts).mockResolvedValue([
      mug,
      tshirt,
      { ...mug, id: 5, name: 'Casquette', stock: 0 },
    ])
    const wrapper = mount(AdminProductsView)
    await flushPromises()

    expect(wrapper.get('.low-alert').text()).toContain('Casquette (épuisé) · T-shirt BDE (2)')
  })
})
