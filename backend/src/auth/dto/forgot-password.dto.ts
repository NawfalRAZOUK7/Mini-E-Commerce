import { IsEmail, MaxLength } from 'class-validator';

/** Body of POST /api/auth/forgot-password (#113). */
export class ForgotPasswordDto {
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(255)
  email: string;
}
