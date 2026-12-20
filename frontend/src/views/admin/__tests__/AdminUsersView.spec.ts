import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import { fetchAdminAssociations, fetchUsers, updateUserRole } from '@/api/admin'
import type { AdminAssociation, AdminUser } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import AdminUsersView from '../AdminUsersView.vue'

vi.mock('@/api/admin', () => ({
  fetchUsers: vi.fn<typeof fetchUsers>(),
  fetchAdminAssociations: vi.fn<typeof fetchAdminAssociations>(),
  updateUserRole: vi.fn<typeof updateUserRole>(),
}))

const bde: AdminAssociation = {
  id: 1,
  name: 'BDE Sciences',
  slug: 'bde-sciences',
  initials: 'BDE',
  description: null,
  pickupLocation: null,
  isActive: true,
}

const admin: AdminUser = {
  id: 1,
  email: 'admin@x.fr',
  firstName: 'Ada',
  lastName: 'Min',
  role: 'ADMIN',
  association: null,
  createdAt: '2026-12-01T00:00:00.000Z',
}
const lina: AdminUser = {
  ...admin,
  id: 5,
  email: 'lina@x.fr',
  firstName: 'Lina',
  lastName: 'Photo',
  role: 'CUSTOMER',
}

function mountView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.stubGlobal('localStorage', undefined)
  const auth = useAuthStore()
  auth.token = 'token'
  auth.user = { id: 1, email: 'admin@x.fr', firstName: 'Ada', lastName: 'Min', role: 'ADMIN' }
  return mount(AdminUsersView, { global: { plugins: [pinia] } })
}

describe('AdminUsersView', () => {
  beforeEach(() => {
    vi.mocked(fetchUsers)
      .mockReset()
      .mockResolvedValue([admin, structuredClone(lina)])
    vi.mocked(fetchAdminAssociations).mockReset().mockResolvedValue([bde])
    vi.mocked(updateUserRole).mockReset()
  })

  it('lists the accounts and never lets me change my own role', async () => {
    const wrapper = mountView()
    await flushPromises()

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.text()).toContain('C’est toi')
    expect(rows[0]?.find('select').exists()).toBe(false)
    expect(rows[1]?.text()).toContain('Client')
  })

  it('makes a customer the manager of an association', async () => {
    vi.mocked(updateUserRole).mockResolvedValue({
      ...lina,
      role: 'MANAGER',
      association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
    })
    const wrapper = mountView()
    await flushPromises()
    const row = () => wrapper.findAll('tbody tr')[1]!

    await row().get('select[aria-label="Rôle de Lina Photo"]').setValue('MANAGER')
    await row().get('select[aria-label="Association de Lina Photo"]').setValue('1')
    await row().get('button').trigger('click')
    await flushPromises()

    expect(updateUserRole).toHaveBeenCalledWith(5, 'MANAGER', 1)
    expect(row().text()).toContain('Manager')
    expect(wrapper.text()).toContain('Lina Photo est maintenant manager (BDE Sciences).')
  })

  it('asks for the association of a new manager', async () => {
    const wrapper = mountView()
    await flushPromises()
    const row = wrapper.findAll('tbody tr')[1]!

    await row.get('select').setValue('MANAGER')
    await row.get('button').trigger('click')

    expect(updateUserRole).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('Choisis l’association de Lina Photo')
  })
})
