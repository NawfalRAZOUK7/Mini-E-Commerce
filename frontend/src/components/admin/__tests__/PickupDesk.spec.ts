import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import { ApiError } from '@/api/http'
import { pickUpOrder } from '@/api/orders'
import type { Order } from '@/api/types'
import PickupDesk from '../PickupDesk.vue'

vi.mock('@/api/orders', () => ({ pickUpOrder: vi.fn<typeof pickUpOrder>() }))

const pickedUp = { id: 42, status: 'PICKED_UP', pickedUpAt: '2026-12-23T10:00:00Z' } as Order

async function typeCode(wrapper: ReturnType<typeof mount>, value: string) {
  await wrapper.get('[name="pickupCode"]').setValue(value)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('PickupDesk (#119)', () => {
  beforeEach(() => {
    vi.mocked(pickUpOrder).mockReset()
  })

  it('hands the order of the typed code over, whatever the case and spaces', async () => {
    vi.mocked(pickUpOrder).mockResolvedValue(pickedUp)
    const wrapper = mount(PickupDesk)

    await typeCode(wrapper, 'k7m 2qx')

    expect(pickUpOrder).toHaveBeenCalledWith('K7M2QX')
    expect(wrapper.text()).toContain('Commande n° 42 remise au client.')
    expect(wrapper.emitted('pickedUp')?.[0]).toEqual([pickedUp])
  })

  it('checks the length before asking the API', async () => {
    const wrapper = mount(PickupDesk)

    await typeCode(wrapper, 'K7M')

    expect(wrapper.text()).toContain('6 caractères')
    expect(pickUpOrder).not.toHaveBeenCalled()
  })

  it('says when no ready order has this code', async () => {
    vi.mocked(pickUpOrder).mockRejectedValue(new ApiError(404, 'Not found'))
    const wrapper = mount(PickupDesk)

    await typeCode(wrapper, 'AAAAAA')

    expect(wrapper.text()).toContain('Aucune commande prête de ton association avec ce code.')
  })

  it('offers no camera where the browser cannot read QR codes', () => {
    const wrapper = mount(PickupDesk)

    expect(wrapper.text()).not.toContain('Scanner le QR code')
  })
})
