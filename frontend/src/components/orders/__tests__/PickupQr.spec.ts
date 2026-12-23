import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import PickupQr from '../PickupQr.vue'

describe('PickupQr (#119)', () => {
  it('draws the QR code of the pickup code and writes the code too', async () => {
    const wrapper = mount(PickupQr, { props: { code: 'K7M2QX', place: 'Local du BDE' } })
    await flushPromises()

    expect(wrapper.find('.pickup__qr svg').exists()).toBe(true)
    expect(wrapper.get('.pickup__qr').attributes('aria-label')).toBe('QR code K7M2QX')
    expect(wrapper.get('.pickup__code').text()).toBe('K7M 2QX')
    expect(wrapper.text()).toContain('Local du BDE')
  })
})
