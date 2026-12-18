/**
 * Illustration of a product while it has no photo: chosen from words in its name.
 * Shared by the home page (hero, showcase) and, later, the product cards.
 */
export type ProductArtKind = 'sweat' | 'ticket' | 'mug' | 'cap' | 'tote' | 'sticker' | 'bottle'

const RULES: ReadonlyArray<[ProductArtKind, RegExp]> = [
  ['sweat', /sweat|t-?shirt|hoodie|pull|polo|maillot/i],
  ['ticket', /place|billet|ticket|gala|soirée|entrée/i],
  ['mug', /mug|tasse|gobelet/i],
  ['cap', /casquette|bonnet|chapeau|cap\b/i],
  ['bottle', /gourde|bouteille/i],
  ['sticker', /sticker|autocollant|badge|pin/i],
  ['tote', /tote|sac|carnet|écharpe/i],
]

/** Soft background behind each illustration (light enough for dark text in both themes). */
export const ART_TINTS: Record<ProductArtKind, string> = {
  sweat: '#dce4ff',
  ticket: '#ffd9cf',
  mug: '#e5f9c2',
  cap: '#e6e9f2',
  tote: '#fff3c4',
  sticker: '#dce4ff',
  bottle: '#d8f3ea',
}

export function productArtKind(name: string): ProductArtKind {
  return RULES.find(([, pattern]) => pattern.test(name))?.[0] ?? 'tote'
}
