import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Association } from './association.entity';
import {
  toAssociationSummary,
  toPublicAssociation,
} from './association.response';
import { AssociationsService } from './associations.service';

type FakeRepository = Record<
  | 'find'
  | 'findOneBy'
  | 'existsBy'
  | 'create'
  | 'save'
  | 'merge'
  | 'createQueryBuilder',
  jest.Mock
>;

function anAssociation(overrides: Partial<Association> = {}): Association {
  return {
    id: 1,
    name: 'BDE Sciences',
    slug: 'bde-sciences',
    initials: 'BDE',
    description: 'Le bureau des élèves.',
    pickupLocation: 'Local du BDE',
    isActive: true,
    createdAt: new Date('2026-12-01'),
    updatedAt: new Date('2026-12-01'),
    ...overrides,
  } as Association;
}

describe('AssociationsService', () => {
  let repository: FakeRepository;
  let service: AssociationsService;

  beforeEach(() => {
    repository = {
      find: jest.fn(),
      createQueryBuilder: jest.fn(),
      findOneBy: jest.fn(),
      existsBy: jest.fn(),
      create: jest.fn((data: Partial<Association>) => ({ ...data })),
      save: jest.fn((a: Association) => Promise.resolve(a)),
      merge: jest.fn(
        (target: Association, ...sources: Partial<Association>[]) =>
          Object.assign(target, ...sources),
      ),
    };
    service = new AssociationsService(
      repository as unknown as Repository<Association>,
    );
  });

  it('lists the active associations sorted by name', async () => {
    repository.find.mockResolvedValue([anAssociation()]);

    await expect(service.findActive()).resolves.toHaveLength(1);
    expect(repository.find).toHaveBeenCalledWith({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
  });

  it('counts the products on sale of each active association (#121)', async () => {
    const query = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        { id: 1, count: '3' },
        { id: '2', count: 1 },
      ]),
    };
    repository.createQueryBuilder = jest.fn(() => query);

    const counts = await service.countProductsOnSale();

    expect([...counts]).toEqual([
      [1, 3],
      [2, 1],
    ]);
    expect(query.innerJoin).toHaveBeenCalledWith(
      'association.products',
      'product',
      'product.isActive = :active',
      { active: true },
    );
  });

  it('finds an active association by its slug', async () => {
    repository.findOneBy.mockResolvedValue(anAssociation());

    await expect(
      service.findActiveBySlug('bde-sciences'),
    ).resolves.toMatchObject({ id: 1 });
    expect(repository.findOneBy).toHaveBeenCalledWith({
      slug: 'bde-sciences',
      isActive: true,
    });
  });

  it('throws 404 for an unknown or inactive association', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await expect(service.findActiveBySlug('nope')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('only counts active associations as usable', async () => {
    repository.existsBy.mockResolvedValue(true);

    await expect(service.existsActive(3)).resolves.toBe(true);
    expect(repository.existsBy).toHaveBeenCalledWith({ id: 3, isActive: true });
  });
});

describe('AssociationsService (admin)', () => {
  let repository: FakeRepository;
  let service: AssociationsService;

  beforeEach(() => {
    repository = {
      find: jest.fn(),
      createQueryBuilder: jest.fn(),
      findOneBy: jest.fn(),
      existsBy: jest.fn().mockResolvedValue(false),
      create: jest.fn((data: Partial<Association>) => ({ ...data })),
      save: jest.fn((a: Association) => Promise.resolve(a)),
      merge: jest.fn(
        (target: Association, ...sources: Partial<Association>[]) =>
          Object.assign(target, ...sources),
      ),
    };
    service = new AssociationsService(
      repository as unknown as Repository<Association>,
    );
  });

  it('lists every association, active or not', async () => {
    repository.find.mockResolvedValue([]);

    await service.findAll();

    expect(repository.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });

  it('creates an active association', async () => {
    const created = await service.create({
      name: 'Club Photo',
      slug: 'club-photo',
      initials: 'PH',
    });

    expect(created).toMatchObject({
      name: 'Club Photo',
      description: null,
      pickupLocation: null,
      isActive: true,
    });
  });

  it('refuses a name or a slug already taken (409)', async () => {
    repository.existsBy.mockResolvedValue(true);

    await expect(
      service.create({ name: 'BDE Sciences', slug: 'bde', initials: 'BDE' }),
    ).rejects.toThrow(ConflictException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('deactivates an association', async () => {
    repository.findOneBy.mockResolvedValue(anAssociation());

    const updated = await service.update(1, { isActive: false });

    expect(updated.isActive).toBe(false);
  });

  it('answers 404 for an unknown association', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await expect(service.update(9, { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('association responses', () => {
  it('never exposes internal fields', () => {
    const association = anAssociation();

    expect(toAssociationSummary(association)).toEqual({
      id: 1,
      name: 'BDE Sciences',
      slug: 'bde-sciences',
      initials: 'BDE',
    });
    expect(toPublicAssociation(association)).toEqual({
      id: 1,
      name: 'BDE Sciences',
      slug: 'bde-sciences',
      initials: 'BDE',
      description: 'Le bureau des élèves.',
      pickupLocation: 'Local du BDE',
    });
  });
});
