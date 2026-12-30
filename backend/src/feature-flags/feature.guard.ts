import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { FeatureFlagsService } from './feature-flags.service';
import { FEATURE_KEY, type FeatureKey } from './feature-keys';

/**
 * #205: a route of a feature that is off answers 404, the same answer as a route that
 * does not exist. It runs after the global guards: without a token, a protected route
 * still answers 401 first.
 */
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly features: FeatureFlagsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const key = this.reflector.getAllAndOverride<FeatureKey | undefined>(
      FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!key || (await this.features.isOn(key))) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request>();
    throw new NotFoundException(
      `Cannot ${request.method} ${request.originalUrl}`,
    );
  }
}
