import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

/** The periods offered by the dashboards (#84, #92), in days. */
export const STATS_PERIODS = [7, 30, 90, 365] as const;

/** Query of GET /api/stats. */
export class StatsQueryDto {
  /** Days counted back from today, today included (default 30). */
  @IsOptional()
  @Type(() => Number)
  @IsIn(STATS_PERIODS, {
    message: `days must be one of ${STATS_PERIODS.join(', ')}`,
  })
  days?: (typeof STATS_PERIODS)[number];
}
