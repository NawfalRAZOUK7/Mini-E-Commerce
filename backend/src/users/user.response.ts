import {
  type AssociationSummary,
  toAssociationSummary,
} from '../associations/association.response';
import type { User, UserRole } from './user.entity';

/** A user in the admin list: never the password hash. */
export interface AdminUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  association: AssociationSummary | null;
  createdAt: Date;
}

/** Requires user.association to be loaded. */
export function toAdminUser(user: User): AdminUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    association: user.association
      ? toAssociationSummary(user.association)
      : null,
    createdAt: user.createdAt,
  };
}
