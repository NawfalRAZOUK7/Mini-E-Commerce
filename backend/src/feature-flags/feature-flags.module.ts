import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FeatureFlagAssociation } from './feature-flag-association.entity';
import { FeatureFlag } from './feature-flag.entity';
import { FeatureFlagsController } from './feature-flags.controller';
import { FeatureFlagsService } from './feature-flags.service';
import { FeatureGuard } from './feature.guard';

/**
 * #205: feature flags. Global: any module can put @Feature() on its routes and ask
 * FeatureFlagsService whether a feature is on for an association.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([FeatureFlag, FeatureFlagAssociation])],
  controllers: [FeatureFlagsController],
  providers: [FeatureFlagsService, FeatureGuard],
  exports: [FeatureFlagsService, FeatureGuard],
})
export class FeatureFlagsModule {}
