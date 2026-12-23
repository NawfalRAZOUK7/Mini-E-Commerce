import { IsString, Matches, MaxLength } from 'class-validator';

/** Body of POST /api/orders/pickup (#119): the code scanned or typed by the staff. */
export class PickupDto {
  @IsString()
  @MaxLength(20)
  @Matches(/^[\sA-Za-z0-9-]+$/, { message: 'code must be a pickup code' })
  code: string;
}
