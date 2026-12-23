import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import type { OrdersService } from '../orders/orders.service';
import { type User, UserRole } from '../users/user.entity';
import type { UsersService } from '../users/users.service';
import { AccountService } from './account.service';

/** A plain copy of a user, to change a field. */
const toRecord = (user: User): Record<string, unknown> => ({
  id: user.id,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role,
  associationId: user.associationId,
});

/** #124, BR17: GDPR export and deletion, with the users and orders services faked. */
describe('AccountService', () => {
  let alice: User;
  let users: Record<
    'findById' | 'findByIdWithPassword' | 'anonymize' | 'updateProfile',
    jest.Mock
  >;
  let orders: Record<'findForUser' | 'countOpenOrders', jest.Mock>;
  let service: AccountService;

  beforeAll(async () => {
    alice = {
      id: 7,
      email: 'alice@example.com',
      firstName: 'Alice',
      lastName: 'Martin',
      role: UserRole.CUSTOMER,
      associationId: null,
      createdAt: new Date('2026-10-01'),
      // Low cost: only for the test
      passwordHash: await hash('secret-password', 4),
    } as User;
  });

  beforeEach(() => {
    users = {
      findById: jest.fn().mockResolvedValue(alice),
      findByIdWithPassword: jest.fn().mockResolvedValue(alice),
      anonymize: jest.fn().mockResolvedValue(undefined),
      updateProfile: jest.fn(),
    };
    orders = {
      findForUser: jest.fn().mockResolvedValue([{ id: 42 }]),
      countOpenOrders: jest.fn().mockResolvedValue(0),
    };
    service = new AccountService(
      users as unknown as UsersService,
      orders as unknown as OrdersService,
    );
  });

  describe('updateProfile (#87)', () => {
    it('changes the name and gives back the public user', async () => {
      const renamed = { ...toRecord(alice), firstName: 'Alicia' };
      users.updateProfile.mockResolvedValue(renamed);

      const user = await service.updateProfile(7, { firstName: 'Alicia' });

      expect(users.updateProfile).toHaveBeenCalledWith(7, {
        firstName: 'Alicia',
      });
      expect(user).toEqual({
        id: 7,
        email: 'alice@example.com',
        firstName: 'Alicia',
        lastName: 'Martin',
        role: UserRole.CUSTOMER,
        associationId: null,
      });
      expect(user).not.toHaveProperty('passwordHash');
    });
  });

  describe('export', () => {
    it('gives the account and its orders, never the password hash', async () => {
      const data = await service.export(7);

      expect(data.account).toEqual({
        id: 7,
        email: 'alice@example.com',
        firstName: 'Alice',
        lastName: 'Martin',
        role: UserRole.CUSTOMER,
        createdAt: new Date('2026-10-01'),
      });
      expect(data.orders).toEqual([{ id: 42 }]);
      expect(JSON.stringify(data)).not.toContain('$2');
      expect(orders.findForUser).toHaveBeenCalledWith(7);
    });

    it('answers 401 for a deleted account', async () => {
      users.findById.mockResolvedValue(null);

      await expect(service.export(7)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('delete', () => {
    it('anonymises the account of a customer who typed their password', async () => {
      await service.delete(7, 'secret-password');

      expect(users.anonymize).toHaveBeenCalledWith(7);
    });

    it('refuses a wrong password (400, the session stays open)', async () => {
      await expect(service.delete(7, 'nope')).rejects.toThrow(
        BadRequestException,
      );
      expect(users.anonymize).not.toHaveBeenCalled();
    });

    it('refuses while an order is still to collect (409)', async () => {
      orders.countOpenOrders.mockResolvedValue(1);

      await expect(service.delete(7, 'secret-password')).rejects.toThrow(
        ConflictException,
      );
      expect(users.anonymize).not.toHaveBeenCalled();
    });

    it.each([UserRole.MANAGER, UserRole.ADMIN])(
      'refuses a %s account (403)',
      async (role) => {
        users.findByIdWithPassword.mockResolvedValue(
          Object.assign(Object.create(alice) as User, { role }),
        );

        await expect(service.delete(7, 'secret-password')).rejects.toThrow(
          ForbiddenException,
        );
      },
    );
  });
});
