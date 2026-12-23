import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const CATALOG_SORTS = [
  'name',
  'price_asc',
  'price_desc',
  'newest',
] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

/** Biggest page the API sends; also the default, so `/products` alone still lists the catalog. */
export const MAX_PAGE_SIZE = 100;

const trimmed = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value,
);

/**
 * Query of GET /api/products (#86): ?q=&association=&category=&sort=&page=&limit=
 * Every parameter is optional; unknown ones are refused (400).
 */
export class CatalogQueryDto {
  /** Words looked for in the name and the description. */
  @IsOptional()
  @trimmed
  @IsString()
  @MaxLength(100)
  q?: string;

  /** Slug of one association. */
  @IsOptional()
  @trimmed
  @IsString()
  @MaxLength(100)
  association?: string;

  /** Slug of one category (#122). */
  @IsOptional()
  @trimmed
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsIn(CATALOG_SORTS)
  sort?: CatalogSort;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;
}
