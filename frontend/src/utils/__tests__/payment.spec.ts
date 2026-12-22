import { describe, expect, it } from 'vitest'

import {
  brandLabel,
  declineMessage,
  formatCardNumber,
  luhnValid,
  TEST_CARDS,
  tokenizeCard,
} from '../payment'

const NOW = new Date('2026-12-22T12:00:00Z')
const valid = { number: '4242 4242 4242 4242', expiry: '12/28', cvc: '123' }

describe('simulated payment', () => {
  it('checks the Luhn checksum', () => {
    expect(luhnValid('4242424242424242')).toBe(true)
    expect(luhnValid('4242424242424241')).toBe(false)
  })

  it('groups the digits by four', () => {
    expect(formatCardNumber('4242424242')).toBe('4242 4242 42')
    expect(formatCardNumber('42a4-2')).toBe('4242')
  })

  it('turns every test card into its token', () => {
    for (const card of TEST_CARDS) {
      expect(tokenizeCard({ ...valid, number: card.number }, NOW)).toEqual({ token: card.token })
    }
  })

  it.each([
    [{ number: '4242 4242 4242 4241' }, 'Numéro de carte invalide.'],
    [{ expiry: '13/28' }, 'Date d’expiration invalide (MM/AA).'],
    [{ expiry: '11/26' }, 'Cette carte a expiré.'],
    [{ cvc: '12' }, 'Le cryptogramme fait 3 ou 4 chiffres.'],
    [
      { number: '4111 1111 1111 1111' },
      'Carte inconnue : utilise une des cartes de test (paiement simulé).',
    ],
  ])('refuses %o', (change, error) => {
    expect(tokenizeCard({ ...valid, ...change }, NOW)).toEqual({ error })
  })

  it('accepts a card until the end of its expiry month', () => {
    expect(tokenizeCard({ ...valid, expiry: '12/26' }, NOW)).toEqual({ token: 'tok_visa' })
  })

  it('explains a declined payment in French', () => {
    expect(declineMessage('The card was declined')).toBe(
      'Paiement refusé : la carte a été refusée.',
    )
    expect(declineMessage('Something else')).toBe(
      'Paiement refusé : réessaie avec une autre carte.',
    )
  })

  it('names the card brands', () => {
    expect(brandLabel('visa')).toBe('Visa')
    expect(brandLabel('mastercard')).toBe('Mastercard')
  })
})
