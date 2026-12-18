import { describe, expect, it } from 'vitest'

import { ART_TINTS, productArtKind } from '../productArt'

describe('productArtKind', () => {
  it.each([
    ['Sweat à capuche BDE', 'sweat'],
    ['T-shirt BDE', 'sweat'],
    ['Place Gala de fin d’année', 'ticket'],
    ['Mug UPPA', 'mug'],
    ['Casquette brodée', 'cap'],
    ['Gourde inox', 'bottle'],
    ['Pack de stickers', 'sticker'],
    ['Tote bag', 'tote'],
  ])('draws "%s" as a %s', (name, kind) => {
    expect(productArtKind(name)).toBe(kind)
  })

  it('falls back to the tote bag', () => {
    expect(productArtKind('Objet mystère')).toBe('tote')
  })

  it('has a background colour for each illustration', () => {
    expect(Object.keys(ART_TINTS).sort()).toEqual(
      ['bottle', 'cap', 'mug', 'sticker', 'sweat', 'ticket', 'tote'].sort(),
    )
  })
})
