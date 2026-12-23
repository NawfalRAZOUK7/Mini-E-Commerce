import { seconds, type ThrottlerModuleOptions } from '@nestjs/throttler';

/**
 * Name of the limit. "default" keeps the standard Retry-After header
 * (another name would add it as a suffix: Retry-After-auth).
 */
export const AUTH_THROTTLER = 'default';

/**
 * #94: at most AUTH_RATE_LIMIT attempts (default 10) per AUTH_RATE_TTL seconds
 * (default 60) on each of login and register, per client IP; then 429 with a
 * Retry-After header. Slows down password guessing and mass sign-ups.
 * Only the routes with ThrottlerGuard are limited.
 */
export function rateLimitOptions(
  get: (key: string) => string | undefined,
): ThrottlerModuleOptions {
  return {
    throttlers: [
      {
        name: AUTH_THROTTLER,
        ttl: seconds(Number(get('AUTH_RATE_TTL') ?? 60)),
        limit: Number(get('AUTH_RATE_LIMIT') ?? 10),
      },
    ],
    errorMessage: 'Too many attempts, try again in a minute',
  };
}
