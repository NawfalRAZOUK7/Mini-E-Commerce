import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UserRole } from './user.entity';
import { type AdminUser, toAdminUser } from './user.response';
import { UsersService } from './users.service';

/** Account management, for admins only. */
@Roles(UserRole.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** GET /api/users -> 200 every account with its role and association */
  @Get()
  async findAll(): Promise<AdminUser[]> {
    const users = await this.users.findAllWithAssociation();
    return users.map(toAdminUser);
  }

  /**
   * PATCH /api/users/:id/role { role, associationId? }
   * -> 200 | 400 invalid, manager without active association, or my own role | 404
   */
  @Patch(':id/role')
  async updateRole(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserRoleDto,
  ): Promise<AdminUser> {
    return toAdminUser(await this.users.updateRole(id, dto, user.sub));
  }
}
