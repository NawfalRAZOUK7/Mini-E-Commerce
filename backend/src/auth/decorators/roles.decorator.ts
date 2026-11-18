import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../users/user.entity';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route (or a whole controller) to some roles, checked by RolesGuard:
 *   @Roles(UserRole.ADMIN)
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
