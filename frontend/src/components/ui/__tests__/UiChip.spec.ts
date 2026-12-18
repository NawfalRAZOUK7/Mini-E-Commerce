import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import UiChip from '../UiChip.vue'

describe('UiChip', () => {
  it('is not pressed by default', () => {
    const wrapper = mount(UiChip, { slots: { default: 'BDS Anglet' } })

    expect(wrapper.attributes('aria-pressed')).toBe('false')
    expect(wrapper.classes()).not.toContain('ui-chip--selected')
  })

  it('toggles its selected state on click', async () => {
    const wrapper = mount(UiChip, {
      props: {
        selected: false,
        'onUpdate:selected': (value: boolean) => wrapper.setProps({ selected: value }),
      },
      slots: { default: 'BDS Anglet' },
    })

    await wrapper.trigger('click')

    expect(wrapper.props('selected')).toBe(true)
    expect(wrapper.attributes('aria-pressed')).toBe('true')
    expect(wrapper.classes()).toContain('ui-chip--selected')
  })
})
