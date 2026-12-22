/**
 * Simulated payment provider, browser side (BR15). Like the test mode of a real provider,
 * it turns a test card into a token: the card number never leaves the browser (BR5),
 * the API only receives the token and charges it.
 */

export interface TestCard {
  number: string
  label: string
  token: string
}

/** The cards the simulated provider knows, shown on the checkout page. */
export const TEST_CARDS: TestCard[] = [
  { number: '4242 4242 4242 4242', label: 'Visa · acceptée', token: 'tok_visa' },
  { number: '5555 5555 5555 4444', label: 'Mastercard · acceptée', token: 'tok_mastercard' },
  { number: '4000 0000 0000 0002', label: 'Refusée', token: 'tok_declined' },
  { number: '4000 0000 0000 9995', label: 'Fonds insuffisants', token: 'tok_insufficient_funds' },
]

export interface CardInput {
  number: string
  /** MM/AA */
  expiry: string
  cvc: string
}

const digitsOf = (value: string) => value.replace(/[\s-]/g, '')

/** Luhn checksum: catches most typing mistakes in a card number. */
export function luhnValid(digits: string): boolean {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

/** Groups the digits by 4 while typing: "4242424242" -> "4242 4242 42". */
export function formatCardNumber(value: string): string {
  return digitsOf(value)
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** A token, or the first problem found in the card (in French, for the form). */
export function tokenizeCard(
  card: CardInput,
  now = new Date(),
): { token: string } | { error: string } {
  const digits = digitsOf(card.number)
  if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) {
    return { error: 'Numéro de carte invalide.' }
  }

  const expiry = /^(\d{2})\s*\/\s*(\d{2})$/.exec(card.expiry.trim())
  const month = Number(expiry?.[1])
  if (!expiry || month < 1 || month > 12) {
    return { error: 'Date d’expiration invalide (MM/AA).' }
  }
  // A card is valid until the last day of its month
  const endOfMonth = new Date(2000 + Number(expiry[2]), month, 1)
  if (endOfMonth <= now) {
    return { error: 'Cette carte a expiré.' }
  }

  if (!/^\d{3,4}$/.test(card.cvc.trim())) {
    return { error: 'Le cryptogramme fait 3 ou 4 chiffres.' }
  }

  const known = TEST_CARDS.find((test) => digitsOf(test.number) === digits)
  if (!known) {
    return { error: 'Carte inconnue : utilise une des cartes de test (paiement simulé).' }
  }
  return { token: known.token }
}

/** Reasons sent by the API with a 402, in French. */
const DECLINE_REASONS: Record<string, string> = {
  'The card was declined': 'la carte a été refusée.',
  'The card has insufficient funds': 'les fonds sont insuffisants.',
}

export function declineMessage(apiMessage: string): string {
  return `Paiement refusé : ${DECLINE_REASONS[apiMessage] ?? 'réessaie avec une autre carte.'}`
}

/** "visa" -> "Visa", for the receipts. */
export function brandLabel(brand: string): string {
  return brand === 'mastercard' ? 'Mastercard' : brand.charAt(0).toUpperCase() + brand.slice(1)
}
