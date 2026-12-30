import type { Repository } from 'typeorm';
import type { FeatureFlag } from './feature-flag.entity';
import { FeatureFlagsService } from './feature-flags.service';

/** #205: which features are on, for everyone or for some associations. */
describe('FeatureFlagsService', () => {
  let repository: { find: jest.Mock };
  let service: FeatureFlagsService;

  const flag = (key: string, associationIds: number[] = []) =>
    ({
      key,
      enabled: true,
      associations: associationIds.map((associationId) => ({
        flagKey: key,
        associationId,
      })),
    }) as unknown as FeatureFlag;

  beforeEach(() => {
    jest.useFakeTimers();
    repository = {
      find: jest
        .fn()
        .mockResolvedValue([flag('promo-codes'), flag('reviews', [3, 1])]),
    };
    service = new FeatureFlagsService(
      repository as unknown as Repository<FeatureFlag>,
    );
  });
  afterEach(() => jest.useRealTimers());

  it('reads only the flags that are on, with their associations', async () => {
    await service.list();

    expect(repository.find).toHaveBeenCalledWith({
      where: { enabled: true },
      relations: { associations: true },
      order: { key: 'ASC' },
    });
  });

  it('lists a flag for everyone with null, another one with its sorted associations', async () => {
    await expect(service.list()).resolves.toEqual([
      { key: 'promo-codes', associationIds: null },
      { key: 'reviews', associationIds: [1, 3] },
    ]);
  });

  it('says a feature is on as soon as one association has it', async () => {
    await expect(service.isOn('promo-codes')).resolves.toBe(true);
    await expect(service.isOn('reviews')).resolves.toBe(true);
    await expect(service.isOn('membership')).resolves.toBe(false);
  });

  it('checks a feature for the shop of one association', async () => {
    await expect(service.isOnFor('promo-codes', 2)).resolves.toBe(true);
    await expect(service.isOnFor('reviews', 3)).resolves.toBe(true);
    await expect(service.isOnFor('reviews', 2)).resolves.toBe(false);
    await expect(service.isOnFor('membership', 1)).resolves.toBe(false);
  });

  it('keeps the flags in memory for a few seconds, then reads them again', async () => {
    await service.isOn('reviews');
    await service.isOn('promo-codes');
    expect(repository.find).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(FeatureFlagsService.CACHE_MS);
    await service.isOn('reviews');
    expect(repository.find).toHaveBeenCalledTimes(2);
  });

  it('reads them again at once after clearCache()', async () => {
    await service.isOn('reviews');
    service.clearCache();
    await service.isOn('reviews');

    expect(repository.find).toHaveBeenCalledTimes(2);
  });
});
