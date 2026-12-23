import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '../../users/user.entity';
import type { UsersService } from '../../users/users.service';
import type { AuthenticatedRequest } from '../auth.types';
import { JwtAuthGuard } from './jwt-auth.guard';

/** #19: the global guard, with a real JwtService and the users service faked. */
describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: 'unit-test-secret' });
  const payload = {
    sub: 7,
    email: 'alice@example.com',
    role: UserRole.CUSTOMER,
  };
  let reflector: { getAllAndOverride: jest.Mock };
  let users: { tokenStatus: jest.Mock };
  let guard: JwtAuthGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    users = { tokenStatus: jest.fn().mockResolvedValue('valid') };
    guard = new JwtAuthGuard(
      jwt,
      reflector as unknown as Reflector,
      users as unknown as UsersService,
    );
  });

  /** A route call with this Authorization header. */
  function context(authorization?: string) {
    const request = { headers: { authorization } } as AuthenticatedRequest;
    const ctx = {
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { ctx, request };
  }

  it('lets a @Public() route through without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
    expect(users.tokenStatus).not.toHaveBeenCalled();
  });

  it('accepts a valid token and puts its payload on the request', async () => {
    const token = await jwt.signAsync(payload);
    const { ctx, request } = context(`Bearer ${token}`);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toMatchObject(payload);
    expect(users.tokenStatus).toHaveBeenCalledWith(7, expect.any(Number));
  });

  it.each([
    ['no header', undefined],
    ['another scheme', 'Basic abc'],
    ['an empty token', 'Bearer '],
  ])('refuses %s', async (_, header) => {
    await expect(guard.canActivate(context(header).ctx)).rejects.toThrow(
      'Missing access token',
    );
  });

  it('refuses a token signed with another secret', async () => {
    const forged = await new JwtService({ secret: 'other' }).signAsync(payload);
    await expect(
      guard.canActivate(context(`Bearer ${forged}`).ctx),
    ).rejects.toThrow('Invalid or expired access token');
  });

  it('refuses an expired token', async () => {
    const expired = await jwt.signAsync(payload, { expiresIn: -10 });
    await expect(
      guard.canActivate(context(`Bearer ${expired}`).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses the token of a deleted account (#124)', async () => {
    users.tokenStatus.mockResolvedValue('deleted');
    const token = await jwt.signAsync(payload);
    await expect(
      guard.canActivate(context(`Bearer ${token}`).ctx),
    ).rejects.toThrow('This account no longer exists');
  });

  it('refuses a token issued before the password changed (#87)', async () => {
    users.tokenStatus.mockResolvedValue('ended');
    const token = await jwt.signAsync(payload);
    await expect(
      guard.canActivate(context(`Bearer ${token}`).ctx),
    ).rejects.toThrow('The password changed: log in again');
  });
});
