import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body of POST /api/associations (admin only). */
export class CreateAssociationDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  /** Lower-case words joined by dashes, used in URLs: "bde-sciences". */
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lower-case words joined by dashes (bde-sciences)',
  })
  @MaxLength(120)
  slug: string;

  /** Logo text: 1 to 4 capital letters or digits ("BDE"). */
  @Transform(trim)
  @Matches(/^[A-Z0-9]{1,4}$/, {
    message: 'initials must be 1 to 4 capital letters or digits',
  })
  initials: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  pickupLocation?: string | null;
}
