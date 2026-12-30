import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import {
  fetchAdminAssociations,
  fetchAdminFeatures,
  fetchFeatureChanges,
  updateFeature,
} from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminAssociation, AdminFeature, FeatureChange } from '@/api/types'
import AdminFeaturesView from '../AdminFeaturesView.vue'

vi.mock('@/api/admin', () => ({
  fetchAdminFeatures: vi.fn<typeof fetchAdminFeatures>(),
  fetchAdminAssociations: vi.fn<typeof fetchAdminAssociations>(),
  fetchFeatureChanges: vi.fn<typeof fetchFeatureChanges>(),
  updateFeature: vi.fn<typeof updateFeature>(),
}))

const association = (id: number, name: string): AdminAssociation => ({
  id,
  name,
  slug: name.toLowerCase(),
  initials: name.slice(0, 3),
  description: null,
  pickupLocation: null,
  isActive: true,
})

const reviews: AdminFeature = {
  key: 'reviews',
  description: 'Avis des clients',
  enabled: false,
  associationIds: null,
  updatedAt: '2026-12-30T10:00:00.000Z',
}
const pwa: AdminFeature = {
  key: 'pwa',
  description: 'Application installable',
  enabled: true,
  associationIds: [2],
  updatedAt: '2026-12-30T10:00:00.000Z',
}
const change: FeatureChange = {
  id: 1,
  key: 'pwa',
  before: { enabled: false, associationIds: null },
  after: { enabled: true, associationIds: [2] },
  by: { id: 1, firstName: 'Ada', lastName: 'Min' },
  at: '2026-12-30T10:00:00.000Z',
}

const row = (wrapper: ReturnType<typeof mount>, key: string) =>
  wrapper.get(`tr[data-flag="${key}"]`)

describe('AdminFeaturesView', () => {
  beforeEach(() => {
    vi.mocked(fetchAdminFeatures)
      .mockReset()
      .mockResolvedValue([structuredClone(pwa), structuredClone(reviews)])
    vi.mocked(fetchAdminAssociations)
      .mockReset()
      .mockResolvedValue([association(1, 'BDE'), association(2, 'Gala')])
    vi.mocked(fetchFeatureChanges).mockReset().mockResolvedValue([change])
    vi.mocked(updateFeature).mockReset()
  })

  it('lists the flags with their state and the log of the changes', async () => {
    const wrapper = mount(AdminFeaturesView)
    await flushPromises()

    expect(row(wrapper, 'pwa').text()).toContain('Activée')
    expect(row(wrapper, 'pwa').text()).toContain('Gala')
    expect(row(wrapper, 'reviews').text()).toContain('Désactivée')
    expect(wrapper.get('ol').text()).toContain('pwa : désactivée → activée pour Gala, par Ada Min')
  })

  it('turns a flag on for everyone', async () => {
    vi.mocked(updateFeature).mockResolvedValue({ ...reviews, enabled: true })
    const wrapper = mount(AdminFeaturesView)
    await flushPromises()

    const line = row(wrapper, 'reviews')
    expect(line.get('button').attributes('disabled')).toBeDefined()
    await line.get('select').setValue('all')
    await line.get('button').trigger('click')
    await flushPromises()

    expect(updateFeature).toHaveBeenCalledWith('reviews', { enabled: true, associationIds: null })
    expect(wrapper.text()).toContain('« reviews » est maintenant activée pour tous.')
    expect(fetchFeatureChanges).toHaveBeenCalledTimes(2)
  })

  it('turns a flag on for the associations ticked', async () => {
    vi.mocked(updateFeature).mockResolvedValue({ ...reviews, enabled: true, associationIds: [1] })
    const wrapper = mount(AdminFeaturesView)
    await flushPromises()

    const line = row(wrapper, 'reviews')
    await line.get('select').setValue('some')
    await line.get('button').trigger('click')
    expect(wrapper.text()).toContain('Choisis au moins une association pour « reviews ».')
    expect(updateFeature).not.toHaveBeenCalled()

    await line.findAll('input[type="checkbox"]')[0]!.setValue(true)
    await line.get('button').trigger('click')
    await flushPromises()
    expect(updateFeature).toHaveBeenCalledWith('reviews', { enabled: true, associationIds: [1] })
  })

  it('keeps the associations of a flag it turns off', async () => {
    vi.mocked(updateFeature).mockResolvedValue({ ...pwa, enabled: false })
    const wrapper = mount(AdminFeaturesView)
    await flushPromises()

    const line = row(wrapper, 'pwa')
    await line.get('select').setValue('off')
    await line.get('button').trigger('click')
    await flushPromises()

    expect(updateFeature).toHaveBeenCalledWith('pwa', { enabled: false, associationIds: [2] })
  })

  it('shows the reason given by the API', async () => {
    vi.mocked(updateFeature).mockRejectedValue(new ApiError(400, 'Unknown association: 9'))
    const wrapper = mount(AdminFeaturesView)
    await flushPromises()

    const line = row(wrapper, 'reviews')
    await line.get('select').setValue('all')
    await line.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Unknown association: 9')
  })
})
