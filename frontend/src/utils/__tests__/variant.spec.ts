import { describe, expect, it } from 'vitest'

import { withVariant } from '../variant'

describe('withVariant', () => {
  it('adds the size or colour after the name', () => {
    expect(withVariant('T-shirt BDE', 'M')).toBe('T-shirt BDE (M)')
  })

  it('keeps the name alone without variant', () => {
    expect(withVariant('Mug UPPA', null)).toBe('Mug UPPA')
    expect(withVariant('Mug UPPA')).toBe('Mug UPPA')
  })
})
