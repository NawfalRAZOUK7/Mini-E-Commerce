import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderItemDto {
  @IsInt()
  @Min(1)
  productId: number;

  /** #118: required when the product has variants (sizes, colours), refused otherwise. */
  @IsOptional()
  @IsInt()
  @Min(1)
  variantId?: number;

  /** BR8: at least 1. The upper bound only stops absurd orders. */
  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;
}

/**
 * Body of POST /api/orders (US11): the content of the local cart and a payment token.
 * No prices (BR3: the server reads them) and no card data (BR5): the browser turns the
 * card into a token of the simulated gateway. Any extra field is rejected with 400
 * by the global ValidationPipe.
 */
export class CreateOrderDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'the cart is empty' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  /** BR15: token of the simulated gateway (tok_visa...), never a card number. */
  @Matches(/^tok_[a-z_]{1,40}$/, {
    message: 'paymentToken must be a payment token',
  })
  paymentToken: string;
}
