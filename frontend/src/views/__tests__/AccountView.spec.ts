import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { changePassword, deleteMyAccount, exportMyData, updateProfile } from '@/api/account'
import { ApiError } from '@/api/http'
import type { User } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import { saveFile } from '@/utils/download'
import AccountView from '../AccountView.vue'

vi.mock('@/api/account', () => ({
  exportMyData: vi.fn<typeof exportMyData>(),
  deleteMyAccount: vi.fn<typeof deleteMyAccount>(),
  updateProfile: vi.fn<typeof updateProfile>(),
  changePassword: vi.fn<typeof changePassword>(),
}))
vi.mock('@/utils/download', () => ({ saveFile: vi.fn<typeof saveFile>() }))

const alice: User = {
  id: 7,
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Martin',
  role: 'CUSTOMER',
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/account', name: 'account', component: { render: () => null } },
    { path: '/login', name: 'login', component: { render: () => null } },
  ],
})

async function mountView(user: User = alice) {
  vi.stubGlobal('localStorage', memoryStorage())
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.token = 'token'
  auth.user = user
  await router.replace('/account')
  const wrapper = mount(AccountView, { global: { plugins: [pinia, router] } })
  return { wrapper, auth }
}

function button(wrapper: Awaited<ReturnType<typeof mountView>>['wrapper'], text: string) {
  return wrapper.findAll('button').find((b) => b.text() === text)!
}

describe('AccountView (#124)', () => {
  beforeEach(() => {
    vi.mocked(exportMyData).mockReset()
    vi.mocked(deleteMyAccount).mockReset()
    vi.mocked(saveFile).mockReset()
  })

  it('offers to change my name and my password (#87)', async () => {
    const { wrapper } = await mountView()

    expect(wrapper.get('#profile-title').text()).toBe('Mon profil')
    expect(wrapper.find('[name="firstName"]').exists()).toBe(true)
    expect(wrapper.get('#password-title').text()).toBe('Mot de passe')
    expect(wrapper.find('[name="newPassword"]').exists()).toBe(true)
  })

  it('shows who is logged in', async () => {
    const { wrapper } = await mountView()

    expect(wrapper.text()).toContain('Alice Martin')
    expect(wrapper.text()).toContain('alice@example.com')
    expect(wrapper.text()).toContain('Client')
  })

  it('downloads my data as a dated JSON file', async () => {
    const blob = new Blob(['{}'], { type: 'application/json' })
    vi.mocked(exportMyData).mockResolvedValue(blob)
    const { wrapper } = await mountView()

    await button(wrapper, 'Télécharger mes données').trigger('click')
    await flushPromises()

    expect(saveFile).toHaveBeenCalledWith(
      blob,
      expect.stringMatching(/^mes-donnees-\d{4}-\d\d-\d\d\.json$/),
    )
  })

  it('asks for the password and the confirmation before deleting', async () => {
    const { wrapper } = await mountView()

    await wrapper.get('form.delete').trigger('submit')

    expect(wrapper.text()).toContain('Tape ton mot de passe et coche la case')
    expect(deleteMyAccount).not.toHaveBeenCalled()
  })

  it('deletes the account, logs out and says so on the login page', async () => {
    vi.mocked(deleteMyAccount).mockResolvedValue()
    const { wrapper, auth } = await mountView()

    await wrapper.get('[name="password"]').setValue('secret')
    await wrapper.get('[name="confirm"]').setValue(true)
    await wrapper.get('form.delete').trigger('submit')
    await flushPromises()

    expect(deleteMyAccount).toHaveBeenCalledWith('secret')
    expect(auth.isAuthenticated).toBe(false)
    expect(router.currentRoute.value.fullPath).toBe('/login?deleted=1')
  })

  it.each([
    [400, 'Le mot de passe n’est pas le bon.'],
    [409, 'Tu as encore une commande en cours'],
  ])('explains a refusal of the API (%i)', async (status, message) => {
    vi.mocked(deleteMyAccount).mockRejectedValue(new ApiError(status, 'refused'))
    const { wrapper, auth } = await mountView()

    await wrapper.get('[name="password"]').setValue('secret')
    await wrapper.get('[name="confirm"]').setValue(true)
    await wrapper.get('form.delete').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain(message)
    expect(auth.isAuthenticated).toBe(true)
  })

  it('does not offer the deletion to a staff account', async () => {
    const { wrapper } = await mountView({ ...alice, role: 'MANAGER', associationId: 1 })

    expect(wrapper.find('form.delete').exists()).toBe(false)
    expect(wrapper.text()).toContain('supprimé par un administrateur')
  })
})
