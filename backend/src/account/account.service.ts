import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { compare } from 'bcryptjs';
import { type PublicUser, toPublicUser } from '../auth/auth.types';
import type { OrderResponse } from '../orders/order.response';
import { OrdersService } from '../orders/orders.service';
import { UserRole } from '../users/user.entity';
import { UsersService } from '../users/users.service';

/** #124: everything the platform keeps about a customer, in one JSON file. */
export interface AccountExport {
  exportedAt: Date;
  account: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    createdAt: Date;
  };
  orders: OrderResponse[];
}

/**
 * The logged-in user's own account: their profile (#87) and the GDPR rights of
 * a customer (#124, BR17): get a copy of their data, delete their account.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly users: UsersService,
    private readonly orders: OrdersService,
  ) {}

  /** #87: changes the name of the account, for every role. */
  async updateProfile(
    userId: number,
    profile: { firstName?: string; lastName?: string },
  ): Promise<PublicUser> {
    return toPublicUser(await this.users.updateProfile(userId, profile));
  }

  async export(userId: number): Promise<AccountExport> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    return {
      exportedAt: new Date(),
      account: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        createdAt: user.createdAt,
      },
      orders: await this.orders.findForUser(userId),
    };
  }

  /**
   * BR17: a customer deletes their own account, after typing their password.
   * Refused for the staff (an admin changes their role first) and while an
   * order is still to collect. The orders stay, linked to an anonymous account.
   */
  async delete(userId: number, password: string): Promise<void> {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    if (user.role !== UserRole.CUSTOMER) {
      throw new ForbiddenException(
        'A staff account is removed by an administrator',
      );
    }
    // 400, not 401: the session is still valid, only this confirmation failed
    if (!(await compare(password, user.passwordHash))) {
      throw new BadRequestException('The password is not correct');
    }
    if ((await this.orders.countOpenOrders(userId)) > 0) {
      throw new ConflictException(
        'Cancel or collect your orders in progress first',
      );
    }
    await this.users.anonymize(userId);
  }
}
