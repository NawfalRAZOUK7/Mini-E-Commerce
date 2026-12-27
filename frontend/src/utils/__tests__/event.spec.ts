import { describe, expect, it } from 'vitest'

import { fromLocalInput, toLocalInput } from '../event'

describe('event dates (#123)', () => {
  it('goes from an ISO date to a datetime-local field and back', () => {
    const iso = '2027-06-12T18:30:00.000Z'
    const local = toLocalInput(iso)
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    expect(fromLocalInput(local)).toBe(iso)
  })

  it('gives an empty field without a date, and no date without a field', () => {
    expect(toLocalInput(null)).toBe('')
    expect(fromLocalInput('')).toBeNull()
    expect(fromLocalInput('not a date')).toBeNull()
  })
})
