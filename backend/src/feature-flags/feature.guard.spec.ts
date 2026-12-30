import { type ExecutionContext, NotFoundException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { FeatureFlagsService } from './feature-flags.service';
import { FeatureGuard } from './feature.guard';

/** #205: the routes of a feature that is off do not exist (404). */
describe('FeatureGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let features: { isOn: jest.Mock };
  let guard: FeatureGuard;

  const context = {
    getHandler: () => 'handler',
    getClass: () => 'controller',
    switchToHttp: () => ({
      getRequest: () => ({ method: 'POST', originalUrl: '/api/promo-codes' }),
    }),
  } as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    features = { isOn: jest.fn() };
    guard = new FeatureGuard(
      reflector as unknown as Reflector,
      features as unknown as FeatureFlagsService,
    );
  });

  it('lets through a route that belongs to no feature', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(features.isOn).not.toHaveBeenCalled();
  });

  it('lets through a route whose feature is on', async () => {
    reflector.getAllAndOverride.mockReturnValue('promo-codes');
    features.isOn.mockResolvedValue(true);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(features.isOn).toHaveBeenCalledWith('promo-codes');
  });

  it('answers 404, like a route that does not exist, when the feature is off', async () => {
    reflector.getAllAndOverride.mockReturnValue('promo-codes');
    features.isOn.mockResolvedValue(false);

    const error = await guard.canActivate(context).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).message).toBe(
      'Cannot POST /api/promo-codes',
    );
  });

  it('reads the feature of the route first, then the one of its controller', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    await guard.canActivate(context);

    expect(reflector.getAllAndOverride).toHaveBeenCalledWith('feature', [
      'handler',
      'controller',
    ]);
  });
});
