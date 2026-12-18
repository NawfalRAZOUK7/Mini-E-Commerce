import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import UiInput from '../UiInput.vue'

describe('UiInput', () => {
  it('links the label to the input', () => {
    const wrapper = mount(UiInput, { props: { label: 'Email' } })
    const input = wrapper.get('input')

    expect(input.attributes('id')).toBeTruthy()
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    expect(wrapper.get('label').text()).toBe('Email')
  })

  it('passes the attributes to the input, not to the wrapper', () => {
    const wrapper = mount(UiInput, {
      props: { label: 'Email' },
      attrs: { type: 'email', autocomplete: 'email', placeholder: 'prenom.nom@etud.univ-pau.fr' },
    })
    const input = wrapper.get('input')

    expect(input.attributes('type')).toBe('email')
    expect(input.attributes('autocomplete')).toBe('email')
    expect(wrapper.get('.ui-field').attributes('type')).toBeUndefined()
  })

  it('updates the model when typing', async () => {
    const wrapper = mount(UiInput, {
      props: {
        label: 'Prénom',
        modelValue: '',
        'onUpdate:modelValue': (value: string | number | undefined) =>
          wrapper.setProps({ modelValue: value }),
      },
    })

    await wrapper.get('input').setValue('Alice')

    expect(wrapper.props('modelValue')).toBe('Alice')
  })

  it('describes the input with its hint', () => {
    const wrapper = mount(UiInput, {
      props: { label: 'Mot de passe', hint: '8 caractères minimum' },
    })
    const hint = wrapper.get('.ui-field__hint')

    expect(wrapper.get('input').attributes('aria-describedby')).toBe(hint.attributes('id'))
  })

  it('shows the error instead of the hint and marks the input invalid', () => {
    const wrapper = mount(UiInput, {
      props: { label: 'Email', hint: 'Ton email étudiant', error: 'Email invalide' },
    })
    const input = wrapper.get('input')
    const error = wrapper.get('[role="alert"]')

    expect(error.text()).toBe('Email invalide')
    expect(wrapper.find('.ui-field__hint').exists()).toBe(false)
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe(error.attributes('id'))
  })

  it('marks required fields', () => {
    const wrapper = mount(UiInput, { props: { label: 'Nom', required: true } })

    expect(wrapper.get('input').attributes('required')).toBeDefined()
    expect(wrapper.get('.ui-field__required').text()).toBe('*')
  })
})
