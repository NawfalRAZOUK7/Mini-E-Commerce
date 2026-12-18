const priceFormatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

/** 35 -> "35,00 €" */
export function formatPrice(amount: number): string {
  return priceFormatter.format(amount)
}

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

/** ISO date from the API -> "18 décembre 2026 à 08:37" (local time) */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}
