import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { IsNull, type Repository } from 'typeorm';
import type { AssociationsService } from '../associations/associations.service';
import { type User, UserRole } from './user.entity';
import { UsersService } from './users.service';

describe('UsersService.findActor', () => {
  let findOneBy: jest.Mock;
  let service: UsersService;

  beforeEach(() => {
    findOneBy = jest.fn();
    service = new UsersService(
      { findOneBy } as unknown as Repository<User>,
      {} as AssociationsService,
    );
  });

  it('reads the role and the association from the database', async () => {
    findOneBy.mockResolvedValue({
      id: 4,
      role: UserRole.MANAGER,
      associationId: 2,
    } as User);

    await expect(service.findActor(4)).resolves.toEqual({
      id: 4,
      role: UserRole.MANAGER,
      associationId: 2,
    });
    // A deleted account (#124) is not an actor
    expect(findOneBy).toHaveBeenCalledWith({ id: 4, deletedAt: IsNull() });
  });

  it('refuses a token whose account was deleted (401)', async () => {
    findOneBy.mockResolvedValue(null);

    await expect(service.findActor(99)).rejects.toThrow(UnauthorizedException);
  });
});

describe('UsersService.updateRole (admin)', () => {
  let user: User;
  let save: jest.Mock;
  let existsActive: jest.Mock;
  let service: UsersService;

  beforeEach(() => {
    user = {
      id: 5,
      role: UserRole.CUSTOMER,
      associationId: null,
    } as User;
    save = jest.fn((u: User) => Promise.resolve(u));
    existsActive = jest.fn().mockResolvedValue(true);
    const repository = {
      findOneBy: jest.fn(({ id }: { id: number }) =>
        Promise.resolve(id === 5 ? user : null),
      ),
      save,
      findOneOrFail: jest.fn(() => Promise.resolve(user)),
    };
    service = new UsersService(
      repository as unknown as Repository<User>,
      { existsActive } as unknown as AssociationsService,
    );
  });

  it('makes a customer the manager of an active association', async () => {
    await service.updateRole(
      5,
      { role: UserRole.MANAGER, associationId: 2 },
      1,
    );

    expect(existsActive).toHaveBeenCalledWith(2);
    expect(user).toMatchObject({ role: UserRole.MANAGER, associationId: 2 });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('refuses a manager without association, or with an inactive one', async () => {
    await expect(
      service.updateRole(5, { role: UserRole.MANAGER }, 1),
    ).rejects.toThrow(BadRequestException);

    existsActive.mockResolvedValue(false);
    await expect(
      service.updateRole(5, { role: UserRole.MANAGER, associationId: 9 }, 1),
    ).rejects.toThrow(BadRequestException);
    expect(save).not.toHaveBeenCalled();
  });

  it('removes the association when a manager becomes a customer again', async () => {
    user.role = UserRole.MANAGER;
    user.associationId = 2;

    await service.updateRole(
      5,
      { role: UserRole.CUSTOMER, associationId: 2 },
      1,
    );

    expect(user).toMatchObject({
      role: UserRole.CUSTOMER,
      associationId: null,
    });
  });

  it('refuses to change my own role', async () => {
    await expect(
      service.updateRole(1, { role: UserRole.CUSTOMER }, 1),
    ).rejects.toThrow(BadRequestException);
  });

  it('answers 404 for an unknown user', async () => {
    await expect(
      service.updateRole(99, { role: UserRole.CUSTOMER }, 1),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('UsersService.tokenStatus (#87)', () => {
  let findOne: jest.Mock;
  let service: UsersService;
  /** 2026-12-23 10:00:00.500 UTC, in seconds: 1798020000 (+ 0.5) */
  const changedAt = new Date(1_798_020_000_500);

  beforeEach(() => {
    findOne = jest.fn();
    service = new UsersService(
      { findOne } as unknown as Repository<User>,
      {} as AssociationsService,
    );
  });

  it('accepts any token while the password never changed', async () => {
    findOne.mockResolvedValue({ id: 4, passwordChangedAt: null });
    await expect(service.tokenStatus(4, 1)).resolves.toBe('valid');
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 4, deletedAt: IsNull() } }),
    );
  });

  it.each([
    [1_798_019_999, 'ended'],
    [1_798_020_000, 'valid'],
    [1_798_020_001, 'valid'],
    [undefined, 'ended'],
  ])('a token issued at %s is %s', async (issuedAt, status) => {
    findOne.mockResolvedValue({ id: 4, passwordChangedAt: changedAt });
    await expect(service.tokenStatus(4, issuedAt)).resolves.toBe(status);
  });

  it('says so when the account was deleted', async () => {
    findOne.mockResolvedValue(null);
    await expect(service.tokenStatus(4, 1)).resolves.toBe('deleted');
  });
});

describe('UsersService.updateProfile (#87)', () => {
  let repository: Record<'update' | 'findOneBy', jest.Mock>;
  let service: UsersService;

  beforeEach(() => {
    repository = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      findOneBy: jest.fn().mockResolvedValue({ id: 4, firstName: 'Léa' }),
    };
    service = new UsersService(
      repository as unknown as Repository<User>,
      {} as AssociationsService,
    );
  });

  it('changes only the fields sent, never those of a deleted account', async () => {
    await expect(
      service.updateProfile(4, { firstName: 'Léa', lastName: undefined }),
    ).resolves.toMatchObject({ firstName: 'Léa' });
    expect(repository.update).toHaveBeenCalledWith(
      { id: 4, deletedAt: IsNull() },
      { firstName: 'Léa' },
    );
  });

  it('writes nothing for an empty body', async () => {
    await service.updateProfile(4, {});
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses a deleted account (401)', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.updateProfile(4, { firstName: 'X' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});

describe('UsersService.updatePassword (#87)', () => {
  it('stores the hash and the date of the change', async () => {
    const update = jest.fn().mockResolvedValue({ affected: 1 });
    const service = new UsersService(
      { update } as unknown as Repository<User>,
      {} as AssociationsService,
    );

    await service.updatePassword(4, 'new-hash');

    expect(update).toHaveBeenCalledWith(
      { id: 4, deletedAt: IsNull() },
      {
        passwordHash: 'new-hash',
        passwordChangedAt: expect.any(Date),
        // A pending reset link stops working (#113)
        passwordResetHash: null,
        passwordResetExpiresAt: null,
      },
    );
  });
});

describe('UsersService, forgotten password (#113)', () => {
  it('keeps the hash and the end of the link', async () => {
    const update = jest.fn().mockResolvedValue({ affected: 1 });
    const service = new UsersService(
      { update } as unknown as Repository<User>,
      {} as AssociationsService,
    );
    const end = new Date('2026-12-27T12:00:00Z');

    await service.setPasswordReset(4, 'a'.repeat(64), end);

    expect(update).toHaveBeenCalledWith(
      { id: 4 },
      { passwordResetHash: 'a'.repeat(64), passwordResetExpiresAt: end },
    );
  });
});
