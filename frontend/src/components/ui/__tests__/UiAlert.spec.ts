import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import UiAlert from '../UiAlert.vue'

describe('UiAlert', () => {
  it('is an info status by default', () => {
    const wrapper = mount(UiAlert, { slots: { default: 'Paiement simulé' } })

    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.classes()).toContain('ui-alert--info')
    expect(wrapper.text()).toContain('Paiement simulé')
  })

  it('uses role="alert" for errors and shows the title', () => {
    const wrapper = mount(UiAlert, {
      props: { tone: 'danger', title: 'Connexion impossible' },
      slots: { default: 'Email ou mot de passe incorrect.' },
    })

    expect(wrapper.attributes('role')).toBe('alert')
    expect(wrapper.get('.ui-alert__title').text()).toBe('Connexion impossible')
  })

  it('emits close from its close button only when dismissible', async () => {
    const plain = mount(UiAlert, { slots: { default: 'Info' } })
    expect(plain.find('button').exists()).toBe(false)

    const dismissible = mount(UiAlert, { props: { dismissible: true }, slots: { default: 'Info' } })
    const close = dismissible.get('button')
    expect(close.attributes('aria-label')).toBe('Fermer le message')

    await close.trigger('click')
    expect(dismissible.emitted('close')).toHaveLength(1)
  })
})
