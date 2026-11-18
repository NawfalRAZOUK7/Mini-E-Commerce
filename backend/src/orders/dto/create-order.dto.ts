import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderItemDto {
  @IsInt()
  @Min(1)
  productId: number;

  /** BR8: at least 1. The upper bound only stops absurd orders. */
  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;
}

/**
 * Body of POST /api/orders (US4): the content of the local cart.
 * No prices (BR3: the server reads them) and no payment data (BR5): any
 * extra field is rejected with 400 by the global ValidationPipe.
 */
export class CreateOrderDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'the cart is empty' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
}
