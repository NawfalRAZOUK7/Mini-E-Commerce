import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

/** Body of POST /api/auth/reset-password (#113). */
export class ResetPasswordDto {
  /** The secret of the link received by email. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  token: string;

  /** Same rules as at sign-up (US6): bcrypt only uses the first 72 bytes. */
  @IsString()
  @MinLength(8, { message: 'newPassword must be at least 8 characters long' })
  @MaxLength(72)
  newPassword: string;
}
