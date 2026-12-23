import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Body of DELETE /api/account (#124): the password confirms it is really the owner. */
export class DeleteAccountDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password: string;
}
