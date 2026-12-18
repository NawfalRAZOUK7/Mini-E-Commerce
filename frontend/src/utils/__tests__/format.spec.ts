import { describe, expect, it } from 'vitest'

import { formatDate, formatPrice } from '../format'

describe('formatPrice', () => {
  // fr-FR puts a (narrow) no-break space before the euro sign: \s matches it
  it('formats euros the French way', () => {
    expect(formatPrice(35)).toMatch(/^35,00\s€$/)
    expect(formatPrice(8.5)).toMatch(/^8,50\s€$/)
  })

  it('groups thousands', () => {
    expect(formatPrice(1234.5)).toMatch(/^1\s234,50\s€$/)
  })
})

describe('formatDate', () => {
  it('writes the date in French', () => {
    expect(formatDate('2026-12-18T10:30:00')).toMatch(/^18 décembre 2026.*10:30$/)
  })
})
