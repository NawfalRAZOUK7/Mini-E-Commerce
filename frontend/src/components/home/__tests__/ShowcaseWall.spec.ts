import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import type { Product } from '@/api/types'
import ShowcaseWall from '../ShowcaseWall.vue'

const products: Product[] = [
  {
    id: 1,
    name: 'Mug UPPA',
    description: null,
    price: 8,
    stock: 60,
    imageUrl: null,
    association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
  },
  {
    id: 2,
    name: 'Sweat à capuche BDE',
    description: null,
    price: 32.5,
    stock: 25,
    imageUrl: null,
    association: { id: 1, name: 'BDE Sciences', slug: 'bde-sciences', initials: 'BDE' },
  },
]

const stubs = { UiButton: { template: '<a><slot /></a>' } }

describe('ShowcaseWall', () => {
  it('fills three decorative columns with the products', () => {
    const wrapper = mount(ShowcaseWall, { props: { products }, global: { stubs } })
    const grid = wrapper.get('.wall__grid')

    expect(grid.attributes('aria-hidden')).toBe('true')
    expect(wrapper.findAll('.wall__column')).toHaveLength(3)
    expect(wrapper.findAll('.tile')).toHaveLength(18)
    expect(grid.text()).toContain('Mug UPPA')
    expect(grid.text()).toMatch(/32,50\s€/)
  })

  it('counts the products in the stats', () => {
    const wrapper = mount(ShowcaseWall, { props: { products }, global: { stubs } })

    expect(wrapper.get('.stats').text()).toContain('2')
    expect(wrapper.get('.stats').text()).toContain('produits au catalogue')
  })

  it('keeps the title and the stats without products', () => {
    const wrapper = mount(ShowcaseWall, { props: { products: [] }, global: { stubs } })

    expect(wrapper.find('.wall__grid').exists()).toBe(false)
    expect(wrapper.get('h2').text()).toBe('Les incontournables')
    expect(wrapper.get('.stats').text()).toContain('0')
  })
})
