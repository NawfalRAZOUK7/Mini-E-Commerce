import { ForbiddenException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { UserRole } from '../users/user.entity';
import { dayOf, daysOf, StatsService } from './stats.service';

/** #84, #92: the queries run on MySQL in test/stats.e2e-spec.ts; here, the rest. */
describe('StatsService', () => {
  it('gives every day of the period, today last', () => {
    const from = new Date(Date.UTC(2026, 11, 29));
    expect(daysOf(from, 4)).toEqual([
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });

  it.each([
    [new Date(Date.UTC(2026, 11, 27)), '2026-12-27'],
    ['2026-12-27', '2026-12-27'],
    ['2026-12-27T00:00:00.000Z', '2026-12-27'],
  ])('reads the day of a DATE column (%s)', (value, day) => {
    expect(dayOf(value)).toBe(day);
  });

  it.each([
    [{ id: 1, role: UserRole.CUSTOMER, associationId: null }],
    [{ id: 2, role: UserRole.MANAGER, associationId: null }],
  ])('refuses who manages no association (%o)', async (actor) => {
    const service = new StatsService({} as DataSource);
    await expect(service.compute(actor, 30)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
