import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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

  findById(id: number): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  /** 401 if the account behind a valid token no longer exists. */
  async findActor(id: number): Promise<Actor> {
    const user = await this.users.findOneBy({ id });
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    return { id: user.id, role: user.role, associationId: user.associationId };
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
