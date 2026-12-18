import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import UiBadge from '../UiBadge.vue'

describe('UiBadge', () => {
  it('is neutral by default', () => {
    const wrapper = mount(UiBadge, { slots: { default: 'BDE Sciences' } })

    expect(wrapper.text()).toBe('BDE Sciences')
    expect(wrapper.classes()).toContain('ui-badge--neutral')
  })

  it('applies the tone', () => {
    const wrapper = mount(UiBadge, { props: { tone: 'success' }, slots: { default: 'Prête' } })

    expect(wrapper.classes()).toContain('ui-badge--success')
  })
})
