import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { FeatureFlagsController } from './feature-flags.controller';
import type { FeatureFlagsService } from './feature-flags.service';
import { Feature } from './feature.decorator';
import { FeatureGuard } from './feature.guard';
import { FEATURE_KEY } from './feature-keys';

/** #205: the list read by the frontend, and the decorator of the guarded routes. */
describe('Feature flags: controller and @Feature()', () => {
  it('lists the features that are on', async () => {
    const enabled = [{ key: 'reviews', associationIds: null }];
    const features = { list: jest.fn().mockResolvedValue(enabled) };
    const controller = new FeatureFlagsController(
      features as unknown as FeatureFlagsService,
    );

    await expect(controller.list()).resolves.toBe(enabled);
  });

  it('marks a route with its feature and puts FeatureGuard on it', () => {
    class PromoCodesController {
      @Feature('promo-codes')
      create(): void {}
    }
    const handler = Object.getOwnPropertyDescriptor(
      PromoCodesController.prototype,
      'create',
    )?.value as () => void;

    expect(new Reflector().get(FEATURE_KEY, handler)).toBe('promo-codes');
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual([
      FeatureGuard,
    ]);
  });
});
