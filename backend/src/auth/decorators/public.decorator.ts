import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Every route requires a valid JWT by default (JwtAuthGuard is global).
 * @Public() opts a route (or a whole controller) out: login, register, catalog, health...
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
