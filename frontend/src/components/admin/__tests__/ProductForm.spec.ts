import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'

import type { Association, ManagedProduct, Product } from '@/api/types'
import ProductForm from '../ProductForm.vue'

const mug: Product = {
  id: 1,
  name: 'Mug UPPA',
  description: 'Mug céramique.',
  price: 8,
  stock: 60,
  imageUrl: null,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
}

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

/** Chooses a file in the photo input (jsdom cannot do it by itself). */
async function choose(wrapper: VueWrapper, file: File) {
  const input = wrapper.get('[name="image"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
}

beforeAll(() => {
  // jsdom has no object URLs
  URL.createObjectURL = vi.fn<typeof URL.createObjectURL>(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn<typeof URL.revokeObjectURL>()
})

async function fill(wrapper: VueWrapper, values: Record<string, string>) {
  for (const [name, value] of Object.entries(values)) {
    await wrapper.get(`[name="${name}"]`).setValue(value)
  }
  await wrapper.get('form').trigger('submit')
}

describe('ProductForm', () => {
  it('sends a new product with clean values', async () => {
    const wrapper = mount(ProductForm, { props: { associations } })

    await wrapper.get('[name="associationId"]').setValue('2')
    await fill(wrapper, { name: ' Gourde ', description: '  ', price: '18,50', stock: '30' })

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: 'Gourde',
        description: null,
        price: 18.5,
        stock: 30,
        imageUrl: null,
        associationId: 2,
        categoryId: null,
        type: 'ITEM',
        eventStartsAt: null,
        eventPlace: null,
      },
      null,
    ])
  })

  it('starts from the product to edit', async () => {
    const wrapper = mount(ProductForm, { props: { product: mug, associations } })

    expect(wrapper.text()).toContain('Modifier « Mug UPPA »')
    await fill(wrapper, { stock: '12' })

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: 'Mug UPPA',
        description: 'Mug céramique.',
        price: 8,
        stock: 12,
        imageUrl: null,
        associationId: 1,
        categoryId: null,
        type: 'ITEM',
        eventStartsAt: null,
        eventPlace: null,
      },
      null,
    ])
  })

  describe('ticket (#123)', () => {
    it('asks for the date and the place of the event, and calls the stock seats', async () => {
      const wrapper = mount(ProductForm, { props: { associations } })
      expect(wrapper.find('[name="eventPlace"]').exists()).toBe(false)

      await wrapper.get('input[name="type"][value="TICKET"]').setValue(true)
      expect(wrapper.text()).toContain('Places')

      await fill(wrapper, { name: 'Gala', price: '25', stock: '120', associationId: '1' })
      expect(wrapper.get('[role="alert"]').text()).toBe(
        'Indique la date et l’heure de l’événement.',
      )

      await wrapper.get('[name="eventStartsAt"]').setValue('2027-06-12T20:30')
      await fill(wrapper, { eventPlace: ' Casino de Biarritz ' })

      expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
        type: 'TICKET',
        eventStartsAt: new Date('2027-06-12T20:30').toISOString(),
        eventPlace: 'Casino de Biarritz',
        stock: 120,
      })
    })

    it('starts from the event of the ticket to edit', () => {
      const wrapper = mount(ProductForm, {
        props: {
          product: {
            ...mug,
            type: 'TICKET',
            eventStartsAt: '2027-06-12T18:30:00.000Z',
            eventPlace: 'Casino de Biarritz',
            isActive: true,
          },
          associations,
        },
      })

      const date = wrapper.get('[name="eventStartsAt"]').element as HTMLInputElement
      expect(new Date(date.value).toISOString()).toBe('2027-06-12T18:30:00.000Z')
      expect((wrapper.get('[name="eventPlace"]').element as HTMLInputElement).value).toBe(
        'Casino de Biarritz',
      )
    })

    it('sends no event for an item', async () => {
      const wrapper = mount(ProductForm, { props: { product: mug, associations } })
      await fill(wrapper, {})
      expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
        type: 'ITEM',
        eventStartsAt: null,
        eventPlace: null,
      })
    })
  })

  describe('category (#122)', () => {
    const categories = [
      { id: 1, name: 'Vêtements', slug: 'vetements' },
      { id: 2, name: 'Goodies', slug: 'goodies' },
    ]

    it('offers the categories, none chosen for a new product', () => {
      const wrapper = mount(ProductForm, { props: { associations, categories } })

      const options = wrapper.findAll('[name="categoryId"] option').map((o) => o.text())
      expect(options).toEqual(['Sans catégorie', 'Vêtements', 'Goodies'])
      expect((wrapper.get('[name="categoryId"]').element as HTMLSelectElement).value).toBe('')
    })

    it('sends the chosen category', async () => {
      const wrapper = mount(ProductForm, { props: { product: mug, associations, categories } })

      await wrapper.get('[name="categoryId"]').setValue('2')
      await wrapper.get('form').trigger('submit')

      expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ categoryId: 2 })
    })

    it('starts from the category of the product, and can remove it', async () => {
      const wrapper = mount(ProductForm, {
        props: { product: { ...mug, category: categories[1] }, associations, categories },
      })
      expect((wrapper.get('[name="categoryId"]').element as HTMLSelectElement).value).toBe('2')

      await wrapper.get('[name="categoryId"]').setValue('')
      await wrapper.get('form').trigger('submit')

      expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ categoryId: null })
    })
  })

  it.each([
    [{ name: '' }, 'Le nom est requis.'],
    [{ price: '-1' }, 'Le prix doit être un nombre positif.'],
    [{ price: '1.234' }, 'Le prix a au plus 2 décimales.'],
    [{ stock: '2.5' }, 'Le stock doit être un entier positif.'],
  ])('refuses invalid values (%o)', async (values, message) => {
    const wrapper = mount(ProductForm, { props: { product: mug, associations } })

    await fill(wrapper, values)

    expect(wrapper.get('[role="alert"]').text()).toBe(message)
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('asks for the association of a new product', async () => {
    const wrapper = mount(ProductForm, { props: { associations } })

    await fill(wrapper, { name: 'Gourde', price: '18', stock: '30' })

    expect(wrapper.get('[role="alert"]').text()).toBe('Choisis l’association qui vend le produit.')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('picks the association when there is only one', async () => {
    const wrapper = mount(ProductForm, { props: { associations: [associations[0]!] } })

    await fill(wrapper, { name: 'Gourde', price: '18', stock: '30' })

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ associationId: 1 })
  })

  it('can be cancelled', async () => {
    const wrapper = mount(ProductForm, { props: { associations } })

    await wrapper.get('button[type="button"]').trigger('click')

    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })
  describe('photo (#82)', () => {
    it('sends the chosen photo with the product and shows a preview', async () => {
      const wrapper = mount(ProductForm, { props: { product: mug, associations } })
      const photo = new File([new Uint8Array(10)], 'mug.png', { type: 'image/png' })

      await choose(wrapper, photo)
      await fill(wrapper, {})

      expect(wrapper.get('.photo__preview').attributes('src')).toBe('blob:preview')
      expect(wrapper.emitted('submit')?.[0]?.[1]).toBe(photo)
    })

    it.each([
      [new File(['<svg/>'], 'x.svg', { type: 'image/svg+xml' }), 'JPEG, PNG ou WebP'],
      [new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' }), '2 Mo'],
    ])('refuses a photo the API would refuse (%#)', async (file, message) => {
      const wrapper = mount(ProductForm, { props: { product: mug, associations } })

      await choose(wrapper, file)
      await fill(wrapper, {})

      expect(wrapper.text()).toContain(message)
      expect(wrapper.emitted('submit')).toBeUndefined()
    })

    it('shows the current photo of the product', () => {
      const wrapper = mount(ProductForm, {
        props: { product: { ...mug, imageUrl: '/api/uploads/a.png' }, associations },
      })

      expect(wrapper.get('.photo__preview').attributes('src')).toBe('/api/uploads/a.png')
    })
  })

  it('shows the stock of the sizes on sale, without letting it be typed (#118)', () => {
    const wrapper = mount(ProductForm, {
      props: {
        product: {
          ...mug,
          isActive: true,
          variants: [
            { id: 1, label: 'M', priceDelta: 0, stock: 3, isActive: true },
            { id: 2, label: 'L', priceDelta: 0, stock: 2, isActive: true },
            { id: 3, label: 'XL', priceDelta: 0, stock: 9, isActive: false },
          ],
        } satisfies ManagedProduct,
        associations,
      },
    })

    const stock = wrapper.get('[name="stock"]')
    expect((stock.element as HTMLInputElement).value).toBe('5')
    expect(stock.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Somme des tailles en vente')
  })
})
