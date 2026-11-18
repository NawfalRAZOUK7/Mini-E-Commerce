import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../users/user.entity';
import type { JwtPayload } from '../auth.types';
import { RolesGuard } from './roles.guard';

/** Minimal ExecutionContext: only what RolesGuard reads. */
function contextWith(user?: Partial<JwtPayload>): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  /** Simulates the roles declared with @Roles() on the route. */
  const routeRequires = (roles: UserRole[] | undefined) =>
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('lets any logged-in user through when the route has no @Roles()', () => {
    routeRequires(undefined);
    expect(
      guard.canActivate(contextWith({ sub: 2, role: UserRole.CUSTOMER })),
    ).toBe(true);
  });

  it('lets an admin through on an admin-only route', () => {
    routeRequires([UserRole.ADMIN]);
    expect(
      guard.canActivate(contextWith({ sub: 1, role: UserRole.ADMIN })),
    ).toBe(true);
  });

  it('rejects a customer on an admin-only route with 403', () => {
    routeRequires([UserRole.ADMIN]);
    expect(() =>
      guard.canActivate(contextWith({ sub: 2, role: UserRole.CUSTOMER })),
    ).toThrow(ForbiddenException);
  });

  it('rejects a request without user on a route with @Roles()', () => {
    routeRequires([UserRole.ADMIN]);
    expect(() => guard.canActivate(contextWith(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('accepts any of several allowed roles', () => {
    routeRequires([UserRole.CUSTOMER, UserRole.ADMIN]);
    expect(
      guard.canActivate(contextWith({ sub: 2, role: UserRole.CUSTOMER })),
    ).toBe(true);
  });
});
