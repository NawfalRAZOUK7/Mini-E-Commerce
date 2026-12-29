import { Transform, Type } from 'class-transformer';
import {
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
} from 'class-validator';
import { ProductType } from '../product.entity';

export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Body of POST /api/products (US19, US25: a manager for their association, or an admin). */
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

  /** #123: ITEM (default) or TICKET; a ticket's stock is its number of seats. */
  @IsOptional()
  @IsEnum(ProductType)
  type?: ProductType;

  /** #123: required for a ticket (ISO date); ignored for an item. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  eventStartsAt?: Date | null;

  /** #123: required for a ticket; ignored for an item. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  eventPlace?: string | null;

  /** URL or path of the image (no upload in this project). */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;
}
