import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import { memoryStorage } from '@/__tests__/memoryStorage'
import { changePassword, updateProfile } from '@/api/account'
import { ApiError } from '@/api/http'
import type { User } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import ProfileForm from '../ProfileForm.vue'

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
  auth.token = 'token'
  auth.user = alice
  const wrapper = mount(ProfileForm, { global: { plugins: [pinia] } })
  return { wrapper, auth }
}

async function submit(wrapper: VueWrapper, firstName: string, lastName: string) {
  await wrapper.get('[name="firstName"]').setValue(firstName)
  await wrapper.get('[name="lastName"]').setValue(lastName)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('ProfileForm (#87)', () => {
  beforeEach(() => {
    vi.mocked(updateProfile).mockReset()
  })

  it('starts from my name', () => {
    const { wrapper } = mountForm()
    expect((wrapper.get('[name="firstName"]').element as HTMLInputElement).value).toBe('Alice')
    expect((wrapper.get('[name="lastName"]').element as HTMLInputElement).value).toBe('Martin')
  })

  it('saves the new name and shows it everywhere', async () => {
    vi.mocked(updateProfile).mockResolvedValue({ ...alice, firstName: 'Léa', lastName: 'Dupont' })
    const { wrapper, auth } = mountForm()

    await submit(wrapper, '  Léa ', 'Dupont')

    expect(updateProfile).toHaveBeenCalledWith({ firstName: 'Léa', lastName: 'Dupont' })
    expect(auth.user?.firstName).toBe('Léa')
    expect(wrapper.text()).toContain('Ton nom est enregistré.')
  })

  it('refuses an empty name without calling the API', async () => {
    const { wrapper } = mountForm()

    await submit(wrapper, ' ', 'Martin')

    expect(updateProfile).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toBe('Le prénom et le nom sont requis.')
  })

  it('says so when the API fails, and keeps my name', async () => {
    vi.mocked(updateProfile).mockRejectedValue(new ApiError(500, 'boom'))
    const { wrapper, auth } = mountForm()

    await submit(wrapper, 'Léa', 'Dupont')

    expect(wrapper.get('[role="alert"]').text()).toBe('L’enregistrement a échoué.')
    expect(auth.user?.firstName).toBe('Alice')
  })
})
