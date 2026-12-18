import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import UiCard from '../UiCard.vue'

describe('UiCard', () => {
  it('is a padded div by default', () => {
    const wrapper = mount(UiCard, { slots: { default: '<p>Contenu</p>' } })

    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.classes()).toContain('ui-card--pad-md')
    expect(wrapper.text()).toBe('Contenu')
  })

  it('renders the chosen element, padding and hover effect', () => {
    const wrapper = mount(UiCard, { props: { as: 'article', padding: 'none', interactive: true } })

    expect(wrapper.element.tagName).toBe('ARTICLE')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['ui-card--pad-none', 'ui-card--interactive']),
    )
  })
})
