import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { QueryFailedError } from 'typeorm';
import { type User, UserRole } from '../users/user.entity';
import type { MailService } from '../mail/mail.service';
import type { UsersService } from '../users/users.service';
import type { JwtPayload } from './auth.types';
import { AuthService, hashResetToken } from './auth.service';

/** #19: sign-up, login and /me, with the users service faked and a real JwtService. */
describe('AuthService', () => {
  const secret = 'unit-test-secret';
  let alice: User;
  let users: Record<
    | 'findByEmail'
    | 'findByEmailWithPassword'
    | 'create'
    | 'findById'
    | 'findByIdWithPassword'
    | 'updatePassword'
    | 'setPasswordReset'
    | 'findByPasswordReset',
    jest.Mock
  >;
  let jwt: JwtService;
  let mail: { send: jest.Mock };
  let service: AuthService;

  beforeAll(async () => {
    alice = {
      id: 7,
      email: 'alice@example.com',
      firstName: 'Alice',
      lastName: 'Martin',
      role: UserRole.CUSTOMER,
      associationId: null,
      // Low cost: only for the test
      passwordHash: await hash('secret-password', 4),
    } as User;
  });

  beforeEach(() => {
    users = {
      findByEmail: jest.fn().mockResolvedValue(null),
      findByEmailWithPassword: jest.fn().mockResolvedValue(alice),
      create: jest
        .fn()
        .mockImplementation((data: Partial<User>) =>
          Promise.resolve(
            Object.assign(Object.create(alice) as User, alice, data, { id: 8 }),
          ),
        ),
      findById: jest.fn().mockResolvedValue(alice),
      findByIdWithPassword: jest.fn().mockResolvedValue(alice),
      updatePassword: jest.fn().mockResolvedValue(undefined),
      setPasswordReset: jest.fn().mockResolvedValue(undefined),
      findByPasswordReset: jest.fn().mockResolvedValue(alice),
    };
    jwt = new JwtService({ secret });
    mail = { send: jest.fn().mockResolvedValue(true) };
    service = new AuthService(
      users as unknown as UsersService,
      jwt,
      mail as unknown as MailService,
      {
        get: (key: string) =>
          key === 'APP_URL' ? 'https://shop.example.com/' : undefined,
      } as unknown as ConfigService,
    );
  });

  const register = () =>
    service.register({
      email: 'bob@example.com',
      password: 'bob-password',
      firstName: 'Bob',
      lastName: 'Durand',
    });

  describe('register', () => {
    it('creates a customer with a hashed password and returns a signed token', async () => {
      const res = await register();

      const created = users.create.mock.calls[0][0] as Partial<User>;
      expect(created).not.toHaveProperty('role'); // the entity default: CUSTOMER
      expect(created.passwordHash).not.toBe('bob-password');
      expect(await compare('bob-password', created.passwordHash!)).toBe(true);

      const payload = await jwt.verifyAsync<JwtPayload>(res.accessToken);
      expect(payload).toMatchObject({ sub: 8, email: 'bob@example.com' });
      expect(res.user).toMatchObject({ id: 8, email: 'bob@example.com' });
      expect(res.user).not.toHaveProperty('passwordHash');
    });

    it('refuses an email already used', async () => {
      users.findByEmail.mockResolvedValue(alice);
      await expect(register()).rejects.toBeInstanceOf(ConflictException);
      expect(users.create).not.toHaveBeenCalled();
    });

    it('turns the duplicate key of two sign-ups at once into a 409', async () => {
      users.create.mockRejectedValue(
        new QueryFailedError('INSERT', [], { code: 'ER_DUP_ENTRY' } as never),
      );
      await expect(register()).rejects.toBeInstanceOf(ConflictException);
    });

    it('lets other database errors through', async () => {
      const error = new Error('connection lost');
      users.create.mockRejectedValue(error);
      await expect(register()).rejects.toBe(error);
    });
  });

  describe('login', () => {
    it('returns a token for the right password', async () => {
      const res = await service.login({
        email: 'alice@example.com',
        password: 'secret-password',
      });
      const payload = await jwt.verifyAsync<JwtPayload>(res.accessToken);
      expect(payload).toMatchObject({ sub: 7, role: UserRole.CUSTOMER });
    });

    it('gives the same error for a wrong password and an unknown email (US7)', async () => {
      const wrong = service.login({
        email: 'alice@example.com',
        password: 'wrong-password',
      });
      await expect(wrong).rejects.toThrow('Invalid email or password');

      users.findByEmailWithPassword.mockResolvedValue(null);
      const unknown = service.login({
        email: 'nobody@example.com',
        password: 'secret-password',
      });
      await expect(unknown).rejects.toThrow('Invalid email or password');
    });
  });

  describe('changePassword (#87)', () => {
    it('stores a new hash and gives a new token', async () => {
      const response = await service.changePassword(
        7,
        'secret-password',
        'a-new-password',
      );

      const [id, newHash] = users.updatePassword.mock.calls[0] as [
        number,
        string,
      ];
      expect(id).toBe(7);
      await expect(compare('a-new-password', newHash)).resolves.toBe(true);
      const payload = await jwt.verifyAsync<JwtPayload>(response.accessToken);
      expect(payload).toMatchObject({ sub: 7, role: UserRole.CUSTOMER });
      expect(response.user).not.toHaveProperty('passwordHash');
    });

    it('refuses a wrong current password (400), and changes nothing', async () => {
      await expect(
        service.changePassword(7, 'wrong-password', 'a-new-password'),
      ).rejects.toThrow('The current password is not correct');
      expect(users.updatePassword).not.toHaveBeenCalled();
    });

    it('refuses the same password', async () => {
      await expect(
        service.changePassword(7, 'secret-password', 'secret-password'),
      ).rejects.toThrow('must be different');
      expect(users.updatePassword).not.toHaveBeenCalled();
    });

    it('refuses an account that no longer exists', async () => {
      users.findByIdWithPassword.mockResolvedValue(null);
      await expect(
        service.changePassword(7, 'secret-password', 'a-new-password'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('forgotten password (#113)', () => {
    /** The secret in the link of the last email. */
    function tokenOfLastMail(): string {
      const [{ text }] = mail.send.mock.lastCall as [{ text: string }];
      return /reset-password#token=([\w-]+)/.exec(text)![1];
    }

    it('emails a link and keeps only the hash of its secret', async () => {
      users.findByEmail.mockResolvedValue(alice);
      const before = Date.now();

      await service.forgotPassword('alice@example.com');

      expect(mail.send).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'alice@example.com' }),
      );
      const [{ text }] = mail.send.mock.lastCall as [{ text: string }];
      // The address of the site, without its last "/"
      expect(text).toContain('https://shop.example.com/reset-password#token=');
      const token = tokenOfLastMail();
      expect(token.length).toBeGreaterThanOrEqual(43);
      const [id, storedHash, end] = users.setPasswordReset.mock.calls[0] as [
        number,
        string,
        Date,
      ];
      expect(id).toBe(7);
      expect(storedHash).toBe(hashResetToken(token));
      expect(storedHash).not.toContain(token);
      // Valid 30 minutes
      expect(end.getTime() - before).toBeGreaterThanOrEqual(30 * 60_000);
      expect(end.getTime() - before).toBeLessThan(31 * 60_000);
    });

    it('answers the same for an unknown email, and sends nothing', async () => {
      users.findByEmail.mockResolvedValue(null);

      await expect(
        service.forgotPassword('nobody@example.com'),
      ).resolves.toBeUndefined();
      expect(users.setPasswordReset).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('sets the new password with a valid link', async () => {
      await service.resetPassword('the-secret', 'a-new-password');

      expect(users.findByPasswordReset).toHaveBeenCalledWith(
        hashResetToken('the-secret'),
        expect.any(Date),
      );
      const [id, newHash] = users.updatePassword.mock.calls[0] as [
        number,
        string,
      ];
      expect(id).toBe(7);
      await expect(compare('a-new-password', newHash)).resolves.toBe(true);
    });

    it('refuses an unknown, used or expired link (400)', async () => {
      users.findByPasswordReset.mockResolvedValue(null);

      await expect(
        service.resetPassword('the-secret', 'a-new-password'),
      ).rejects.toThrow('This link is invalid or has expired');
      expect(users.updatePassword).not.toHaveBeenCalled();
    });
  });

  describe('me', () => {
    it('returns the public fields of the account', async () => {
      await expect(service.me(7)).resolves.toEqual({
        id: 7,
        email: 'alice@example.com',
        firstName: 'Alice',
        lastName: 'Martin',
        role: UserRole.CUSTOMER,
        associationId: null,
      });
    });

    it('refuses an account that no longer exists', async () => {
      users.findById.mockResolvedValue(null);
      await expect(service.me(7)).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });
});
