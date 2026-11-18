import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/** Body of POST /api/auth/login (US7). */
export class LoginDto {
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
