import { describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'

import type { Association, Product } from '@/api/types'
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
      },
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
      },
    ])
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
})
