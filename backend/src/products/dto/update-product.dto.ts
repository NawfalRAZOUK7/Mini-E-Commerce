import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ProductType } from '../product.entity';
import { trim } from './create-product.dto';

/** Only validate a field if the client sent it (null is NOT allowed for required columns). */
const ifSent = ValidateIf((_object, value) => value !== undefined);

/**
 * Body of PATCH /api/products/:id (admin only): every field is optional.
 * isActive: true reactivates a product that was deleted (deactivated).
 */
export class UpdateProductDto {
  @ifSent
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ifSent
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999.99)
  price?: number;

  @ifSent
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number;

  @ifSent
  @IsInt()
  @Min(1)
  associationId?: number;

  /** #122: another category, or null to remove it. */
  @IsOptional()
  @IsInt()
  @Min(1)
  categoryId?: number | null;

  /** #123: ITEM or TICKET. */
  @ifSent
  @IsEnum(ProductType)
  type?: ProductType;

  /** #123: date of the event of a ticket. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  eventStartsAt?: Date | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  eventPlace?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;

  @ifSent
  @IsBoolean()
  isActive?: boolean;
}
