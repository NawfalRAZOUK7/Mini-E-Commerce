import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import UiSelect from '../UiSelect.vue'

const options = [
  { value: 'new', label: 'Nouveautés' },
  { value: 'price-asc', label: 'Prix croissant' },
]

describe('UiSelect', () => {
  it('shows the options and links the label', () => {
    const wrapper = mount(UiSelect, { props: { label: 'Trier par', options } })
    const select = wrapper.get('select')

    expect(wrapper.get('label').attributes('for')).toBe(select.attributes('id'))
    expect(wrapper.findAll('option').map((option) => option.text())).toEqual([
      'Nouveautés',
      'Prix croissant',
    ])
  })

  it('updates the model when an option is chosen', async () => {
    const wrapper = mount(UiSelect, {
      props: {
        label: 'Trier par',
        options,
        modelValue: 'new',
        'onUpdate:modelValue': (value: string | number | undefined) =>
          wrapper.setProps({ modelValue: value }),
      },
    })

    await wrapper.get('select').setValue('price-asc')

    expect(wrapper.props('modelValue')).toBe('price-asc')
  })
})
