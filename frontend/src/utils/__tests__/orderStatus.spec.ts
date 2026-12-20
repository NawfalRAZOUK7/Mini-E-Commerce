import { describe, expect, it } from 'vitest'

import { nextStaffStep, STATUS_LABELS } from '../orderStatus'

describe('order statuses', () => {
  it('has a French label for every status', () => {
    expect(STATUS_LABELS).toEqual({
      CONFIRMED: 'Confirmée',
      READY: 'Prête',
      PICKED_UP: 'Retirée',
      CANCELLED: 'Annulée',
    })
  })

  it('gives the next step of the association, none once the order is closed', () => {
    expect(nextStaffStep('CONFIRMED')).toEqual({ status: 'READY', label: 'Marquer prête' })
    expect(nextStaffStep('READY')).toEqual({ status: 'PICKED_UP', label: 'Marquer retirée' })
    expect(nextStaffStep('PICKED_UP')).toBeNull()
    expect(nextStaffStep('CANCELLED')).toBeNull()
  })
})
