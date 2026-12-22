import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import { createAssociation, fetchAdminAssociations, updateAssociation } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminAssociation } from '@/api/types'
import AdminAssociationsView from '../AdminAssociationsView.vue'

vi.mock('@/api/admin', () => ({
  fetchAdminAssociations: vi.fn<typeof fetchAdminAssociations>(),
  createAssociation: vi.fn<typeof createAssociation>(),
  updateAssociation: vi.fn<typeof updateAssociation>(),
}))

const bde: AdminAssociation = {
  id: 1,
  name: 'BDE Sciences',
  slug: 'bde-sciences',
  initials: 'BDE',
  description: null,
  pickupLocation: 'Local du BDE',
  isActive: true,
}
const gala: AdminAssociation = {
  ...bde,
  id: 3,
  name: 'Gala UPPA',
  slug: 'gala-uppa',
  initials: 'GA',
  isActive: false,
}

function buttonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const button = wrapper.findAll('button').find((b) => b.text() === text)
  if (!button) throw new Error(`No button "${text}"`)
  return button
}

describe('AdminAssociationsView', () => {
  beforeEach(() => {
    vi.mocked(fetchAdminAssociations).mockReset().mockResolvedValue([bde, gala])
    vi.mocked(createAssociation).mockReset()
    vi.mocked(updateAssociation).mockReset()
  })

  it('lists active and hidden associations', async () => {
    const wrapper = mount(AdminAssociationsView)
    await flushPromises()

    const rows = wrapper.findAll('.row')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.text()).toContain('BDE Sciences')
    expect(rows[0]?.text()).toContain('Active')
    expect(rows[1]?.text()).toContain('Masquée')
    expect(rows[1]?.text()).toContain('Réactiver')
  })

  it('creates an association, the slug following the name', async () => {
    vi.mocked(createAssociation).mockResolvedValue({ ...bde, id: 7, name: 'Club Photo' })
    const wrapper = mount(AdminAssociationsView)
    await flushPromises()

    await buttonByText(wrapper, 'Nouvelle association').trigger('click')
    await wrapper.get('[name="name"]').setValue('Club Photo')
    expect((wrapper.get('[name="slug"]').element as HTMLInputElement).value).toBe('club-photo')
    await wrapper.get('[name="initials"]').setValue('ph')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(createAssociation).toHaveBeenCalledWith({
      name: 'Club Photo',
      slug: 'club-photo',
      initials: 'PH',
      description: null,
      pickupLocation: null,
    })
    expect(wrapper.text()).toContain('« Club Photo » a été créée.')
    expect(fetchAdminAssociations).toHaveBeenCalledTimes(2)
  })

  it('shows the reason when the slug is taken', async () => {
    vi.mocked(createAssociation).mockRejectedValue(
      new ApiError(409, 'The slug "bde-sciences" is already used'),
    )
    const wrapper = mount(AdminAssociationsView)
    await flushPromises()

    await buttonByText(wrapper, 'Nouvelle association').trigger('click')
    await wrapper.get('[name="name"]').setValue('BDE Sciences')
    await wrapper.get('[name="initials"]').setValue('BDE')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('already used')
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('hides an association and its products', async () => {
    vi.mocked(updateAssociation).mockResolvedValue({ ...bde, isActive: false })
    const wrapper = mount(AdminAssociationsView)
    await flushPromises()

    await wrapper.get('button[aria-label="Masquer BDE Sciences"]').trigger('click')
    await flushPromises()

    expect(updateAssociation).toHaveBeenCalledWith(1, { isActive: false })
    expect(wrapper.findAll('.row')[0]?.text()).toContain('Masquée')
    expect(wrapper.text()).toContain('et ses produits sont masqués')
  })
})
