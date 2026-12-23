import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body of POST /api/products (US5, admin only). */
export class CreateProductDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  /** Euros, at most 2 decimals; matches DECIMAL(10,2). Never negative (BR8). */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999.99)
  price: number;

  /** Never negative (BR8); the column is also UNSIGNED. */
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock: number;

  /**
   * The association that sells the product (it must exist and be active).
   * Required for an admin; a manager may leave it out: it is then their own association (BR12).
   */
  @IsOptional()
  @IsInt()
  @Min(1)
  associationId?: number;

  /** #122: an existing category, or null / left out for none. */
  @IsOptional()
  @IsInt()
  @Min(1)
  categoryId?: number | null;

  /** URL or path of the image (no upload in this project). */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;
}
