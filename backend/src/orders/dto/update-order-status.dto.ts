import { IsIn } from 'class-validator';
import { OrderStatus } from '../order.entity';

/** Body of PATCH /api/orders/:id/status (staff): the next step of the order. */
export class UpdateOrderStatusDto {
  @IsIn([OrderStatus.READY, OrderStatus.PICKED_UP, OrderStatus.CANCELLED])
  status: OrderStatus;
}
