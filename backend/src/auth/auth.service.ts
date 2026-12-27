import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { passwordResetMail } from '../mail/password-reset.mail';
import type { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import {
  type AuthResponse,
  type JwtPayload,
  type PublicUser,
  toPublicUser,
} from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

/** bcrypt cost factor: 2^10 rounds, about 100 ms per hash. */
const BCRYPT_ROUNDS = 10;

/** #113: how long the link of a forgotten password works. */
export const PASSWORD_RESET_MINUTES = 30;

/** #113: only this hash of the secret of a link is stored. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  /** Address of the site, for the links in the emails (#113). */
  private readonly appUrl: string;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.appUrl = (
      config.get<string>('APP_URL') ?? 'http://localhost:8081'
    ).replace(/\/+$/, '');
  }

  /** US6: creates a CUSTOMER account. Admins are only created by seed (BR9). */
  async register(dto: RegisterDto): Promise<AuthResponse> {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('Email already in use');
    }

    try {
      const user = await this.users.create({
        email: dto.email,
        passwordHash: await hash(dto.password, BCRYPT_ROUNDS),
        firstName: dto.firstName,
        lastName: dto.lastName,
      });
      return this.issueSession(user);
    } catch (error) {
      // Two sign-ups with the same email at the same time: the unique index catches it
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException('Email already in use');
      }
      throw error;
    }
  }

  /** US7: same error whether the email or the password is wrong, so emails can't be guessed. */
  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.users.findByEmailWithPassword(dto.email);

    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueSession(user);
  }

  /** Reloads the user from the database, so a deleted account is rejected even with a valid token. */
  async me(userId: number): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User no longer exists');
    }
    return toPublicUser(user);
  }

  /**
   * #87: the user changes their password, after typing the current one.
   * The sessions opened before end (see UsersService.tokenStatus); this one
   * goes on with the new token returned.
   */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthResponse> {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    // 400, not 401: the session is still valid, only this confirmation failed
    if (!(await compare(currentPassword, user.passwordHash))) {
      throw new BadRequestException('The current password is not correct');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException(
        'The new password must be different from the current one',
      );
    }
    await this.users.updatePassword(
      userId,
      await hash(newPassword, BCRYPT_ROUNDS),
    );
    return this.issueSession(user);
  }

  /**
   * #113: sends a link to choose a new password, valid PASSWORD_RESET_MINUTES.
   * Says nothing about the email: the answer is the same whether an account
   * uses it or not, and the email is sent without waiting for it.
   */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user || user.deletedAt) {
      return;
    }
    // 32 random bytes: 256 bits, impossible to guess before the link expires
    const token = randomBytes(32).toString('base64url');
    await this.users.setPasswordReset(
      user.id,
      hashResetToken(token),
      new Date(Date.now() + PASSWORD_RESET_MINUTES * 60_000),
    );
    const link = `${this.appUrl}/reset-password#token=${token}`;
    void this.mail.send(passwordResetMail(user, link, PASSWORD_RESET_MINUTES));
  }

  /**
   * #113: the new password, with the secret of the link. The link works once;
   * as with a change of password (#87), every open session ends.
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const user = await this.users.findByPasswordReset(
      hashResetToken(token),
      new Date(),
    );
    if (!user) {
      throw new BadRequestException('This link is invalid or has expired');
    }
    // Also clears the link (see UsersService.updatePassword)
    await this.users.updatePassword(
      user.id,
      await hash(newPassword, BCRYPT_ROUNDS),
    );
  }

  /** A new token for this user, with the public fields of the account. */
  async issueSession(user: User): Promise<AuthResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: toPublicUser(user),
    };
  }
}
