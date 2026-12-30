import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { UpdateFeatureFlagDto } from './dto/update-feature-flag.dto';
import {
  type AdminFeature,
  type FeatureChange,
  FeatureFlagsAdminService,
} from './feature-flags-admin.service';

/** #237: the admin page of the feature flags (admins only). */
@Roles(UserRole.ADMIN)
@Controller('features')
export class FeatureFlagsAdminController {
  constructor(private readonly admin: FeatureFlagsAdminService) {}

  /** GET /api/features/manage -> 200 every flag, on or off, with its description */
  @Get('manage')
  findAll(): Promise<AdminFeature[]> {
    return this.admin.findAll();
  }

  /** GET /api/features/changes -> 200 the last 50 changes, newest first */
  @Get('changes')
  changes(): Promise<FeatureChange[]> {
    return this.admin.changes();
  }

  /**
   * PATCH /api/features/:key { enabled, associationIds? }
   * -> 200 the flag | 400 invalid body or unknown association | 403 not admin | 404 unknown flag
   */
  @Patch(':key')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('key') key: string,
    @Body() dto: UpdateFeatureFlagDto,
  ): Promise<AdminFeature> {
    return this.admin.update(key, dto, user.sub);
  }
}
