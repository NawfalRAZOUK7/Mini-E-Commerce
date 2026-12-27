import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

/** Dashboards of the back office (#84 manager, #92 admin). */
@Module({
  imports: [UsersModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
