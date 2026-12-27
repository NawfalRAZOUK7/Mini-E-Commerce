import { Controller, Get, Query } from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { StatsQueryDto } from './dto/stats-query.dto';
import type { StatsResponse } from './stats.response';
import { StatsService } from './stats.service';

@Controller('stats')
export class StatsController {
  constructor(
    private readonly stats: StatsService,
    private readonly users: UsersService,
  ) {}

  /**
   * GET /api/stats?days=7|30|90|365 -> 200 the dashboard of the period:
   * every association for an admin (#92), their own for a manager (#84)
   * | 400 another period | 401 | 403 a customer
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get()
  async get(
    @CurrentUser() user: JwtPayload,
    @Query() query: StatsQueryDto,
  ): Promise<StatsResponse> {
    return this.stats.compute(
      await this.users.findActor(user.sub),
      query.days ?? 30,
    );
  }
}
