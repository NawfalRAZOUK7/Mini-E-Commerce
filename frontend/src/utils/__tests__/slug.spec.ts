import { describe, expect, it } from 'vitest'

import { slugify } from '../slug'

describe('slugify', () => {
  it.each([
    ['Club Photo', 'club-photo'],
    ['Ciné Club !', 'cine-club'],
    ['  BDE   Sciences  ', 'bde-sciences'],
    ['Gala 2027', 'gala-2027'],
  ])('turns "%s" into "%s"', (text, slug) => {
    expect(slugify(text)).toBe(slug)
  })
})
