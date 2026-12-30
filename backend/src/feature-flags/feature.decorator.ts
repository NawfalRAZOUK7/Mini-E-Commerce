import { SetMetadata, UseGuards, applyDecorators } from '@nestjs/common';
import { FeatureGuard } from './feature.guard';
import { FEATURE_KEY, type FeatureKey } from './feature-keys';

/**
 * #205: the route (or the whole controller) belongs to a feature behind a flag:
 * while the flag is off for everyone, it answers 404.
 */
export const Feature = (key: FeatureKey): MethodDecorator & ClassDecorator =>
  applyDecorators(SetMetadata(FEATURE_KEY, key), UseGuards(FeatureGuard));
