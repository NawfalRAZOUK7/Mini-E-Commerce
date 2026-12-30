import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';

/** Body of PATCH /api/features/:key (admin, #237). */
export class UpdateFeatureFlagDto {
  @IsBoolean()
  enabled: boolean;

  /** The associations the flag is limited to; null or absent: everyone. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  associationIds?: number[] | null;
}
