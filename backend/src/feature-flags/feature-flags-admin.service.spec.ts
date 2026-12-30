import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import { FeatureFlagAssociation } from './feature-flag-association.entity';
import { FeatureFlagChange } from './feature-flag-change.entity';
import { FeatureFlag } from './feature-flag.entity';
import { FeatureFlagsAdminService } from './feature-flags-admin.service';
import type { FeatureFlagsService } from './feature-flags.service';

/** #237: the admin page changes a flag and writes who did it. */
describe('FeatureFlagsAdminService', () => {
  const updatedAt = new Date('2026-12-30T10:00:00Z');
  let flagRow: { key: string; enabled: boolean } | null;
  let links: { flagKey: string; associationId: number }[];
  let associations: number[];
  let manager: {
    findOne: jest.Mock;
    find: jest.Mock;
    delete: jest.Mock;
    insert: jest.Mock;
    update: jest.Mock;
  };
  let flags: { find: jest.Mock; findOneOrFail: jest.Mock };
  let changeLog: { find: jest.Mock };
  let features: { clearCache: jest.Mock };
  let service: FeatureFlagsAdminService;

  beforeEach(() => {
    flagRow = { key: 'reviews', enabled: false };
    links = [];
    associations = [1, 2, 3];
    manager = {
      findOne: jest.fn(() => Promise.resolve(flagRow)),
      // links of the flag, or the associations that exist
      find: jest.fn((entity: unknown) =>
        Promise.resolve(
          entity === FeatureFlagAssociation
            ? links
            : associations.map((id) => ({ id })),
        ),
      ),
      delete: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    flags = {
      find: jest.fn(),
      findOneOrFail: jest.fn(() =>
        Promise.resolve({
          key: 'reviews',
          description: 'Avis',
          enabled: true,
          associations: [{ associationId: 3 }, { associationId: 1 }],
          updatedAt,
        }),
      ),
    };
    changeLog = { find: jest.fn() };
    features = { clearCache: jest.fn() };
    const dataSource = {
      transaction: (work: (m: typeof manager) => unknown) => work(manager),
    };
    service = new FeatureFlagsAdminService(
      flags as unknown as Repository<FeatureFlag>,
      changeLog as unknown as Repository<FeatureFlagChange>,
      dataSource as unknown as DataSource,
      features as unknown as FeatureFlagsService,
    );
  });

  it('lists every flag, on or off, with its associations in order', async () => {
    flags.find.mockResolvedValue([
      {
        key: 'pwa',
        description: 'PWA',
        enabled: false,
        associations: [],
        updatedAt,
      },
      {
        key: 'reviews',
        description: 'Avis',
        enabled: true,
        associations: [{ associationId: 4 }, { associationId: 2 }],
        updatedAt,
      },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      {
        key: 'pwa',
        description: 'PWA',
        enabled: false,
        associationIds: null,
        updatedAt,
      },
      {
        key: 'reviews',
        description: 'Avis',
        enabled: true,
        associationIds: [2, 4],
        updatedAt,
      },
    ]);
  });

  it('turns a flag on for some associations, logs it and clears the cache', async () => {
    const result = await service.update(
      'reviews',
      { enabled: true, associationIds: [3, 1] },
      7,
    );

    expect(manager.findOne).toHaveBeenCalledWith(FeatureFlag, {
      where: { key: 'reviews' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.delete).toHaveBeenCalledWith(FeatureFlagAssociation, {
      flagKey: 'reviews',
    });
    expect(manager.insert).toHaveBeenCalledWith(FeatureFlagAssociation, [
      { flagKey: 'reviews', associationId: 1 },
      { flagKey: 'reviews', associationId: 3 },
    ]);
    expect(manager.update).toHaveBeenCalledWith(
      FeatureFlag,
      { key: 'reviews' },
      { enabled: true, updatedAt: expect.any(Date) as Date },
    );
    expect(manager.insert).toHaveBeenCalledWith(FeatureFlagChange, {
      flagKey: 'reviews',
      userId: 7,
      enabledBefore: false,
      enabledAfter: true,
      associationsBefore: null,
      associationsAfter: '1,3',
    });
    expect(features.clearCache).toHaveBeenCalled();
    expect(result.associationIds).toEqual([1, 3]);
  });

  it('turns a flag on for everyone: no association rows', async () => {
    links = [{ flagKey: 'reviews', associationId: 2 }];
    flagRow = { key: 'reviews', enabled: true };

    await service.update('reviews', { enabled: true, associationIds: null }, 7);

    expect(manager.insert).toHaveBeenCalledTimes(1);
    expect(manager.insert).toHaveBeenCalledWith(
      FeatureFlagChange,
      expect.objectContaining({
        associationsBefore: '2',
        associationsAfter: null,
      }),
    );
  });

  it('writes nothing when nothing changes', async () => {
    links = [{ flagKey: 'reviews', associationId: 1 }];
    flagRow = { key: 'reviews', enabled: true };

    await service.update('reviews', { enabled: true, associationIds: [1] }, 7);

    expect(manager.delete).not.toHaveBeenCalled();
    expect(manager.insert).not.toHaveBeenCalled();
    expect(features.clearCache).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown flag', async () => {
    flagRow = null;

    await expect(
      service.update('nope', { enabled: true }, 7),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 400 for an unknown association, and changes nothing', async () => {
    associations = [1];

    await expect(
      service.update('reviews', { enabled: true, associationIds: [1, 9] }, 7),
    ).rejects.toThrow(new BadRequestException('Unknown association: 9'));
    expect(manager.insert).not.toHaveBeenCalled();
    expect(features.clearCache).not.toHaveBeenCalled();
  });

  it('gives the last changes with who made them', async () => {
    const at = new Date('2026-12-30T11:00:00Z');
    changeLog.find.mockResolvedValue([
      {
        id: 2,
        flagKey: 'reviews',
        enabledBefore: true,
        enabledAfter: false,
        associationsBefore: '1,3',
        associationsAfter: '1,3',
        user: null,
        createdAt: at,
      },
      {
        id: 1,
        flagKey: 'reviews',
        enabledBefore: false,
        enabledAfter: true,
        associationsBefore: null,
        associationsAfter: '1,3',
        user: { id: 7, firstName: 'Ada', lastName: 'Admin', email: 'x' },
        createdAt: at,
      },
    ]);

    const changes = await service.changes();

    expect(changeLog.find).toHaveBeenCalledWith({
      relations: { user: true },
      order: { id: 'DESC' },
      take: 50,
    });
    expect(changes[0]).toEqual({
      id: 2,
      key: 'reviews',
      before: { enabled: true, associationIds: [1, 3] },
      after: { enabled: false, associationIds: [1, 3] },
      by: null,
      at,
    });
    expect(changes[1].by).toEqual({
      id: 7,
      firstName: 'Ada',
      lastName: 'Admin',
    });
    expect(changes[1].before.associationIds).toBeNull();
  });
});
