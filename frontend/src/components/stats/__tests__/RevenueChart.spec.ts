import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import type { DailyStats } from '@/api/stats'
import RevenueChart from '../RevenueChart.vue'

/** Intl puts narrow no-break spaces in amounts ("36,00 €"): compare with plain ones. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

const daily: DailyStats[] = [
  { date: '2026-12-25', orders: 0, revenue: 0 },
  { date: '2026-12-26', orders: 2, revenue: 36 },
  { date: '2026-12-27', orders: 1, revenue: 8 },
]

describe('RevenueChart (#84, #92)', () => {
  it('draws one bar per day with sales, none for an empty day', () => {
    const wrapper = mount(RevenueChart, { props: { daily } })
    expect(wrapper.findAll('.chart__bar')).toHaveLength(2)
  })

  it('gives every day to the keyboard and to screen readers', () => {
    const wrapper = mount(RevenueChart, { props: { daily } })
    const targets = wrapper.findAll('.chart__hit')
    expect(targets).toHaveLength(3)
    expect(plain(targets[1]!.attributes('aria-label')!)).toBe('26 déc. : 36,00 €, 2 commande(s)')
  })

  it('shows the numbers of a day on hover', async () => {
    const wrapper = mount(RevenueChart, { props: { daily } })
    await wrapper.findAll('.chart__hit')[1]!.trigger('mouseenter')

    const tip = plain(wrapper.get('.chart__tip').text())
    expect(tip).toContain('26 déc.')
    expect(tip).toContain('36,00 €')
    expect(tip).toContain('2 commandes')

    await wrapper.get('svg').trigger('mouseleave')
    expect(wrapper.find('.chart__tip').exists()).toBe(false)
  })

  it('forgets the hovered day when the period changes', async () => {
    const wrapper = mount(RevenueChart, { props: { daily } })
    await wrapper.findAll('.chart__hit')[2]!.trigger('mouseenter')

    await wrapper.setProps({ daily: daily.slice(0, 1) })

    expect(wrapper.find('.chart__tip').exists()).toBe(false)
    expect(wrapper.findAll('.chart__hit')).toHaveLength(1)
  })

  it('rounds the top of the axis', () => {
    const wrapper = mount(RevenueChart, { props: { daily } })
    const labels = wrapper.findAll('.chart__grid text').map((t) => plain(t.text()))
    expect(labels).toEqual(['0 €', '25 €', '50 €'])
  })

  it('has the same numbers in a table', () => {
    const wrapper = mount(RevenueChart, { props: { daily } })
    const rows = wrapper.findAll('tbody tr').map((r) => plain(r.text()))
    expect(rows[1]).toContain('36,00 €')
    expect(rows).toHaveLength(3)
  })
})
