import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from './create-product.dto';

/** Body of POST /api/products/:id/variants (#118): a new size or colour. */
export class CreateVariantDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  label: string;

  /** Never negative (BR8); the column is also UNSIGNED. */
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock: number;

  /** Euros added to the price of the product (an XL may cost more). Default 0. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-99_999_999.99)
  @Max(99_999_999.99)
  priceDelta?: number;
}

/** Body of PATCH /api/products/:id/variants/:variantId: only the fields sent. */
export class UpdateVariantDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  label?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(-99_999_999.99)
  @Max(99_999_999.99)
  priceDelta?: number;

  /** false: no longer sold (kept for past orders); true: on sale again. */
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
