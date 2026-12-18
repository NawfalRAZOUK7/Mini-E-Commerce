import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Association } from './association.entity';
import {
  toAssociationSummary,
  toPublicAssociation,
} from './association.response';
import { AssociationsService } from './associations.service';

type FakeRepository = Record<'find' | 'findOneBy' | 'existsBy', jest.Mock>;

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
    repository = { find: jest.fn(), findOneBy: jest.fn(), existsBy: jest.fn() };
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
