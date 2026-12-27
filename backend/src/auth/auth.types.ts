import type { Request } from 'express';
import type { User, UserRole } from '../users/user.entity';

/** What the JWT contains. `sub` (subject) is the user id, as in the JWT standard. */
export interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
  /** Issued at, in seconds: set by the JWT library when it signs the token. */
  iat?: number;
}

/** A request that went through JwtAuthGuard: the decoded token is in `user`. */
export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

/** User fields that are safe to send to the client (never the password hash). */
export interface PublicUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  /** Set for managers only. */
  associationId: number | null;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    associationId: user.associationId ?? null,
  };
}
