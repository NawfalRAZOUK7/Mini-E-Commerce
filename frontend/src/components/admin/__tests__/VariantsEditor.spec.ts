import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'

import { addVariant, updateVariant } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { ManagedProduct, ManagedVariant } from '@/api/types'
import VariantsEditor from '../VariantsEditor.vue'

vi.mock('@/api/admin', () => ({
  addVariant: vi.fn<typeof addVariant>(),
  updateVariant: vi.fn<typeof updateVariant>(),
}))

const m: ManagedVariant = { id: 11, label: 'M', priceDelta: 0, stock: 4, isActive: true }
const xl: ManagedVariant = { id: 12, label: 'XL', priceDelta: 2.5, stock: 0, isActive: true }

const tshirt: ManagedProduct = {
  id: 2,
  name: 'T-shirt BDE',
  description: null,
  price: 15,
  stock: 4,
  imageUrl: null,
  isActive: true,
  association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
  variants: [xl, m],
}

function mountEditor(product: ManagedProduct = tshirt) {
  return mount(VariantsEditor, { props: { product } })
}

function buttonByText(wrapper: VueWrapper, text: string, row = 0) {
  return wrapper
    .findAll('tbody tr')
    [row]!.findAll('button')
    .find((b) => b.text() === text)!
}

describe('VariantsEditor (#118)', () => {
  beforeEach(() => {
    vi.mocked(addVariant).mockReset()
    vi.mocked(updateVariant).mockReset()
  })

  it('lists the variants in the order they were added, with their price and state', () => {
    const wrapper = mountEditor()
    const rows = wrapper.findAll('tbody tr')

    expect(rows).toHaveLength(3) // M, XL and the "new" row
    expect((rows[0]!.get('input').element as HTMLInputElement).value).toBe('M')
    expect(rows[1]!.text()).toContain('17,50')
    expect(rows[1]!.text()).toContain('Épuisée')
    expect(wrapper.text()).toContain('somme des variantes en vente (4)')
  })

  it('adds a variant and tells the parent', async () => {
    const list = [m, xl, { id: 13, label: 'L', priceDelta: 0, stock: 6, isActive: true }]
    vi.mocked(addVariant).mockResolvedValue(list)
    const wrapper = mountEditor()

    await wrapper.get('[name="variantLabel"]').setValue(' L ')
    await wrapper.get('[name="variantStock"]').setValue('6')
    await buttonByText(wrapper, '+ Ajouter', 2).trigger('click')
    await flushPromises()

    expect(addVariant).toHaveBeenCalledWith(2, { label: 'L', stock: 6, priceDelta: 0 })
    expect(wrapper.emitted('changed')?.[0]).toEqual([list])
    expect(wrapper.findAll('tbody tr')).toHaveLength(4)
    expect((wrapper.get('[name="variantLabel"]').element as HTMLInputElement).value).toBe('')
  })

  it.each([
    [{ variantLabel: '', variantStock: '3' }, 'Indique la taille'],
    [{ variantLabel: 'S', variantStock: '-1' }, 'Le stock doit être un entier positif.'],
    [
      { variantLabel: 'S', variantStock: '1', variantPriceDelta: '-20' },
      'Une variante ne peut pas coûter moins de 0 €.',
    ],
  ])('checks a new variant before sending it (%o)', async (values, message) => {
    const wrapper = mountEditor()

    for (const [name, value] of Object.entries(values)) {
      await wrapper.get(`[name="${name}"]`).setValue(value)
    }
    await buttonByText(wrapper, '+ Ajouter', 2).trigger('click')

    expect(wrapper.text()).toContain(message)
    expect(addVariant).not.toHaveBeenCalled()
  })

  it('shows the message of the API (label already used)', async () => {
    vi.mocked(addVariant).mockRejectedValue(new ApiError(409, 'The variant "m" already exists'))
    const wrapper = mountEditor()

    await wrapper.get('[name="variantLabel"]').setValue('m')
    await wrapper.get('[name="variantStock"]').setValue('1')
    await buttonByText(wrapper, '+ Ajouter', 2).trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('The variant "m" already exists')
  })

  it('saves a changed row only', async () => {
    vi.mocked(updateVariant).mockResolvedValue([{ ...m, stock: 9 }, xl])
    const wrapper = mountEditor()
    const save = buttonByText(wrapper, 'Enregistrer')
    expect(save.attributes('disabled')).toBeDefined()

    await wrapper.get('[aria-label="Stock de M"]').setValue('9')
    expect(buttonByText(wrapper, 'Enregistrer').attributes('disabled')).toBeUndefined()
    await buttonByText(wrapper, 'Enregistrer').trigger('click')
    await flushPromises()

    expect(updateVariant).toHaveBeenCalledWith(2, 11, { label: 'M', stock: 9, priceDelta: 0 })
  })

  it('takes a variant off sale and puts it back', async () => {
    vi.mocked(updateVariant).mockResolvedValue([{ ...m, isActive: false }, xl])
    const wrapper = mountEditor()

    await buttonByText(wrapper, 'Retirer').trigger('click')
    await flushPromises()

    expect(updateVariant).toHaveBeenCalledWith(2, 11, { isActive: false })
    expect(wrapper.findAll('tbody tr')[0]!.text()).toContain('Retirée')
    expect(buttonByText(wrapper, 'Remettre en vente')).toBeDefined()
  })

  it('explains what variants are when there is none', () => {
    const wrapper = mountEditor({ ...tshirt, variants: [] })

    expect(wrapper.text()).toContain('Optionnel : ajoute des tailles')
  })
})
