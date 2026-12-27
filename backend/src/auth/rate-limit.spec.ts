import { ThrottlerGuard } from '@nestjs/throttler';
import { AccountController } from '../account/account.controller';
import { AuthController } from './auth.controller';
import { AUTH_THROTTLER, rateLimitOptions } from './rate-limit';

/** Guards set with @UseGuards on one route of AuthController. */
function guardsOf(
  route: 'login' | 'register' | 'forgotPassword' | 'resetPassword' | 'me',
): unknown[] | undefined {
  const handler = Object.getOwnPropertyDescriptor(
    AuthController.prototype,
    route,
  )?.value as object;
  return Reflect.getMetadata('__guards__', handler) as unknown[] | undefined;
}

describe('rate limit of login and register (#94)', () => {
  it('allows 10 attempts per minute by default', () => {
    expect(rateLimitOptions(() => undefined)).toMatchObject({
      throttlers: [{ name: AUTH_THROTTLER, ttl: 60_000, limit: 10 }],
    });
  });

  it('can be changed with AUTH_RATE_LIMIT and AUTH_RATE_TTL', () => {
    const env: Record<string, string> = {
      AUTH_RATE_LIMIT: '3',
      AUTH_RATE_TTL: '30',
    };
    expect(rateLimitOptions((key) => env[key])).toMatchObject({
      throttlers: [{ name: AUTH_THROTTLER, ttl: 30_000, limit: 3 }],
    });
  });

  it.each([
    'login',
    'register',
    // #113: guessing an email or the secret of a link
    'forgotPassword',
    'resetPassword',
  ] as const)('guards %s, and only the sign-in routes', (route) => {
    expect(guardsOf(route)).toContain(ThrottlerGuard);
    expect(guardsOf('me')).toBeUndefined();
  });

  it('guards the change of password, which checks the current one (#87)', () => {
    const handler = Object.getOwnPropertyDescriptor(
      AccountController.prototype,
      'changePassword',
    )?.value as object;
    expect(Reflect.getMetadata('__guards__', handler)).toContain(
      ThrottlerGuard,
    );
  });
});
