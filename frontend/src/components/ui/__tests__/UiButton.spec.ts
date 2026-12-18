import { beforeAll, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import UiButton from '../UiButton.vue'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'home', component: { render: () => null } },
    { path: '/cart', name: 'cart', component: { render: () => null } },
  ],
})

describe('UiButton', () => {
  beforeAll(() => router.push('/'))

  it('is a primary medium button of type "button" by default', () => {
    const wrapper = mount(UiButton, { slots: { default: 'Ajouter' } })
    const button = wrapper.get('button')

    expect(button.text()).toBe('Ajouter')
    expect(button.attributes('type')).toBe('button')
    expect(button.classes()).toEqual(
      expect.arrayContaining(['ui-button--primary', 'ui-button--md']),
    )
  })

  it('applies the variant, the size and the full width', () => {
    const wrapper = mount(UiButton, {
      props: { variant: 'lime', size: 'lg', block: true, type: 'submit' },
      slots: { default: 'Valider' },
    })
    const button = wrapper.get('button')

    expect(button.attributes('type')).toBe('submit')
    expect(button.classes()).toEqual(
      expect.arrayContaining(['ui-button--lime', 'ui-button--lg', 'ui-button--block']),
    )
  })

  it('emits click, but not when disabled', async () => {
    const enabled = mount(UiButton, { slots: { default: 'OK' } })
    await enabled.get('button').trigger('click')
    expect(enabled.emitted('click')).toHaveLength(1)

    const disabled = mount(UiButton, { props: { disabled: true }, slots: { default: 'OK' } })
    expect(disabled.get('button').attributes('disabled')).toBeDefined()
  })

  it('is disabled and busy while loading', () => {
    const wrapper = mount(UiButton, { props: { loading: true }, slots: { default: 'Envoi' } })
    const button = wrapper.get('button')

    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('aria-busy')).toBe('true')
    expect(wrapper.find('.ui-button__spinner').exists()).toBe(true)
  })

  it('renders a router link with "to"', () => {
    const wrapper = mount(UiButton, {
      props: { to: { name: 'cart' } },
      slots: { default: 'Panier' },
      global: { plugins: [router] },
    })

    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('a').attributes('href')).toBe('/cart')
  })

  it('renders a plain link with "href"', () => {
    const wrapper = mount(UiButton, {
      props: { href: 'https://www.univ-pau.fr', variant: 'ghost' },
      slots: { default: 'UPPA' },
    })

    expect(wrapper.get('a').attributes('href')).toBe('https://www.univ-pau.fr')
    expect(wrapper.get('a').classes()).toContain('ui-button--ghost')
  })
})
