import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

/** Body of POST /api/account/password (#87). */
export class ChangePasswordDto {
  /** Typed again: a session left open is not enough to change the password. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  currentPassword: string;

  /** Same rules as at sign-up (US6): bcrypt only uses the first 72 bytes. */
  @IsString()
  @MinLength(8, { message: 'newPassword must be at least 8 characters long' })
  @MaxLength(72)
  newPassword: string;
}
