import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { trim } from './create-association.dto';

/** Only validate a field if the client sent it (null is NOT allowed for required columns). */
const ifSent = ValidateIf((_object, value) => value !== undefined);

/**
 * Body of PATCH /api/associations/:id (admin only): every field is optional.
 * isActive: false hides the association and its products (BR11); true brings them back.
 */
export class UpdateAssociationDto {
  @ifSent
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ifSent
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug must be lower-case words joined by dashes (bde-sciences)',
  })
  @MaxLength(120)
  slug?: string;

  @ifSent
  @Transform(trim)
  @Matches(/^[A-Z0-9]{1,4}$/, {
    message: 'initials must be 1 to 4 capital letters or digits',
  })
  initials?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  pickupLocation?: string | null;

  @ifSent
  @IsBoolean()
  isActive?: boolean;
}
