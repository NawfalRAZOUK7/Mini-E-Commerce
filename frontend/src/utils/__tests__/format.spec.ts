import { describe, expect, it } from 'vitest'

import { formatPrice } from '../format'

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
