import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { changePassword, updateProfile } from '@/api/account'
import { ApiError } from '@/api/http'
import type { User } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import PasswordForm from '../PasswordForm.vue'

vi.mock('@/api/account', () => ({
  updateProfile: vi.fn<typeof updateProfile>(),
  changePassword: vi.fn<typeof changePassword>(),
}))

const alice: User = {
  id: 7,
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Martin',
  role: 'CUSTOMER',
}

function mountForm() {
  vi.stubGlobal('localStorage', memoryStorage())
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.token = 'old-token'
  auth.user = alice
  const wrapper = mount(PasswordForm, { global: { plugins: [pinia] } })
  return { wrapper, auth }
}

async function submit(wrapper: VueWrapper, current: string, next: string, confirm = next) {
  await wrapper.get('[name="currentPassword"]').setValue(current)
  await wrapper.get('[name="newPassword"]').setValue(next)
  await wrapper.get('[name="confirmPassword"]').setValue(confirm)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

const value = (wrapper: VueWrapper, name: string) =>
  (wrapper.get(`[name="${name}"]`).element as HTMLInputElement).value

describe('PasswordForm (#87)', () => {
  beforeEach(() => {
    vi.mocked(changePassword).mockReset()
  })

  it('changes the password and goes on with the new token', async () => {
    vi.mocked(changePassword).mockResolvedValue({ accessToken: 'new-token', user: alice })
    const { wrapper, auth } = mountForm()

    await submit(wrapper, 'old-password', 'a-new-password')

    expect(changePassword).toHaveBeenCalledWith('old-password', 'a-new-password')
    expect(auth.token).toBe('new-token')
    expect(wrapper.text()).toContain('Ton mot de passe est changé.')
    // Nothing stays in the fields
    expect(value(wrapper, 'currentPassword')).toBe('')
    expect(value(wrapper, 'newPassword')).toBe('')
  })

  it.each([
    ['', 'a-new-password', 'a-new-password', 'Tape ton mot de passe actuel.'],
    ['old-password', 'short', 'short', 'au moins 8 caractères'],
    ['old-password', 'x'.repeat(73), 'x'.repeat(73), 'au plus 72 caractères'],
    ['old-password', 'a-new-password', 'another-one', 'sont différents'],
    ['old-password', 'old-password', 'old-password', 'différent de l’actuel'],
  ])('checks the form before calling the API (%#)', async (current, next, confirm, message) => {
    const { wrapper } = mountForm()

    await submit(wrapper, current, next, confirm)

    expect(changePassword).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain(message)
  })

  it.each([
    [400, 'Le mot de passe actuel n’est pas le bon.'],
    [429, 'Trop de tentatives. Réessaie dans une minute.'],
    [500, 'Le changement a échoué.'],
  ])('explains an error %i of the API, and keeps the old token', async (status, message) => {
    vi.mocked(changePassword).mockRejectedValue(new ApiError(status, 'error'))
    const { wrapper, auth } = mountForm()

    await submit(wrapper, 'wrong-password', 'a-new-password')

    expect(wrapper.get('[role="alert"]').text()).toBe(message)
    expect(auth.token).toBe('old-token')
  })
})
