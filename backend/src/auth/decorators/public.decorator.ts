import { SetMetadata } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Every route requires a valid JWT by default (JwtAuthGuard is global).
 * @Public() opts a route (or a whole controller) out: login, register, catalog, health...
 * On a route, the API documentation (#93) also shows it needs no token.
 */
export const Public =
  (): MethodDecorator & ClassDecorator =>
  (target: object, key?: string | symbol, descriptor?: PropertyDescriptor) => {
    if (key !== undefined && descriptor) {
      SetMetadata(IS_PUBLIC_KEY, true)(target, key, descriptor);
      ApiOperation({ security: [] })(target, key, descriptor);
      return;
    }
    SetMetadata(IS_PUBLIC_KEY, true)(target as never);
  };
