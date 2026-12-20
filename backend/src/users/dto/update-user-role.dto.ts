import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { UserRole } from '../user.entity';

/** Body of PATCH /api/users/:id/role (admin only). */
export class UpdateUserRoleDto {
  @IsEnum(UserRole)
  role: UserRole;

  /** Required for a manager (BR11), ignored for the other roles. */
  @IsOptional()
  @IsInt()
  @Min(1)
  associationId?: number;
}
