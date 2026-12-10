const priceFormatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

/** 35 -> "35,00 €" */
export function formatPrice(amount: number): string {
  return priceFormatter.format(amount)
}
