/** #123: dates of the events of the tickets, in the time of the browser. */
const eventFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const shortFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/** "samedi 12 juin 2027 à 20:30" */
export function formatEventDate(iso: string): string {
  return eventFormatter.format(new Date(iso))
}

/** "12 juin à 20:30", for a card */
export function formatEventShort(iso: string): string {
  return shortFormatter.format(new Date(iso))
}

/** ISO date -> value of <input type="datetime-local"> in local time ("2027-06-12T20:30"). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

/** Value of <input type="datetime-local"> (local time) -> ISO date, or null when empty/invalid. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
