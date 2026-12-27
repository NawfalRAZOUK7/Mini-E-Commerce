import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';
import { IsNull, Repository } from 'typeorm';
import { AssociationsService } from '../associations/associations.service';
import type { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { User, UserRole } from './user.entity';

/** Who is doing an action, as read from the database (not from the token, which can be stale). */
export interface Actor {
  id: number;
  role: UserRole;
  associationId: number | null;
}

export interface CreateUserData {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role?: UserRole;
}

/** Emails are compared case-insensitively: always store and search them in lower case. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly associations: AssociationsService,
  ) {}

  /** Admin: every account with its association, admins first (enum order), then by name. */
  findAllWithAssociation(): Promise<User[]> {
    return this.users.find({
      // Deleted accounts (#124) are only kept for the orders
      where: { deletedAt: IsNull() },
      relations: { association: true },
      order: { role: 'DESC', lastName: 'ASC', firstName: 'ASC' },
    });
  }

  /**
   * Admin: gives a role. A manager needs an active association (BR11);
   * the other roles have none. An admin cannot change their own role
   * (the shop must never be left without an admin by mistake).
   */
  async updateRole(
    id: number,
    dto: UpdateUserRoleDto,
    actorId: number,
  ): Promise<User> {
    if (id === actorId) {
      throw new BadRequestException('You cannot change your own role');
    }
    const user = await this.users.findOneBy({ id });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }

    let associationId: number | null = null;
    if (dto.role === UserRole.MANAGER) {
      if (dto.associationId === undefined) {
        throw new BadRequestException('A manager needs an association');
      }
      if (!(await this.associations.existsActive(dto.associationId))) {
        throw new BadRequestException(
          `Association ${dto.associationId} does not exist or is inactive`,
        );
      }
      associationId = dto.associationId;
    }

    user.role = dto.role;
    user.associationId = associationId;
    await this.users.save(user);
    return this.users.findOneOrFail({
      where: { id },
      relations: { association: true },
    });
  }

  /** A deleted account (#124) is "not found", like one that never existed. */
  findById(id: number): Promise<User | null> {
    return this.users.findOneBy({ id, deletedAt: IsNull() });
  }

  /**
   * Checked on every request. Can a token of this account, issued at
   * `issuedAt` (JWT `iat`, in seconds), still be used? `deleted` once the account is deleted (#124), `ended` when
   * the password changed after the token was issued (#87).
   */
  async tokenStatus(
    id: number,
    issuedAt: number | undefined,
  ): Promise<'valid' | 'deleted' | 'ended'> {
    const user = await this.users.findOne({
      where: { id, deletedAt: IsNull() },
      select: { id: true, passwordChangedAt: true },
    });
    if (!user) {
      return 'deleted';
    }
    // `iat` has a precision of one second: compare in seconds
    const changedAt = user.passwordChangedAt
      ? Math.floor(user.passwordChangedAt.getTime() / 1000)
      : null;
    if (changedAt !== null && (issuedAt ?? 0) < changedAt) {
      return 'ended';
    }
    return 'valid';
  }

  /** 401 if the account behind a valid token no longer exists. */
  async findActor(id: number): Promise<Actor> {
    const user = await this.findById(id);
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    return { id: user.id, role: user.role, associationId: user.associationId };
  }

  /** #87: the user changes their own name. */
  async updateProfile(
    id: number,
    profile: { firstName?: string; lastName?: string },
  ): Promise<User> {
    const changes = Object.fromEntries(
      Object.entries(profile).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(changes).length > 0) {
      await this.users.update({ id, deletedAt: IsNull() }, changes);
    }
    const user = await this.findById(id);
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    return user;
  }

  /**
   * #87: a new password; the tokens issued before it are refused from now on.
   * Any "forgotten password" link still pending stops working too (#113).
   */
  async updatePassword(id: number, passwordHash: string): Promise<void> {
    await this.users.update(
      { id, deletedAt: IsNull() },
      {
        passwordHash,
        passwordChangedAt: new Date(),
        passwordResetHash: null,
        passwordResetExpiresAt: null,
      },
    );
  }

  /** #113: the link of a forgotten password; it replaces the previous one. */
  async setPasswordReset(
    id: number,
    hash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.users.update(
      { id },
      { passwordResetHash: hash, passwordResetExpiresAt: expiresAt },
    );
  }

  /** #113: the active account behind a link, if the link is still valid. */
  findByPasswordReset(hash: string, now: Date): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .where('user.passwordResetHash = :hash', { hash })
      .andWhere('user.passwordResetExpiresAt > :now', { now })
      .andWhere('user.deletedAt IS NULL')
      .getOne();
  }

  /** Loads passwordHash too: only to confirm a password before a sensitive action. */
  findByIdWithPassword(id: number): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id })
      .andWhere('user.deletedAt IS NULL')
      .getOne();
  }

  /**
   * #124 (GDPR): removes every personal data of the account but keeps the row,
   * so the orders of the associations keep their customer. The new email is
   * unique and unusable, the password unknown to anyone: nobody can log in.
   */
  async anonymize(id: number): Promise<void> {
    await this.users.update(
      { id },
      {
        email: `deleted-${id}@deleted.invalid`,
        firstName: 'Compte',
        lastName: 'supprimé',
        passwordHash: await hash(randomUUID(), 10),
        deletedAt: new Date(),
      },
    );
    // #88: the favorites are personal data too; the orders stay (BR17)
    await this.users.manager.delete('Favorite', { userId: id });
    await this.users.manager.delete('StockAlert', { userId: id }); // #125
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({ email: normalizeEmail(email) });
  }

  /**
   * Same as findByEmail, but also loads passwordHash (hidden by default, select: false).
   * Only used to check a password at login.
   */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: normalizeEmail(email) })
      .getOne();
  }

  async create(data: CreateUserData): Promise<User> {
    const user = this.users.create({
      ...data,
      email: normalizeEmail(data.email),
      role: data.role ?? UserRole.CUSTOMER,
    });
    return this.users.save(user);
  }
}
