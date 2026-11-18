import { Body, Controller, Post } from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import type { OrderResponse } from './order.response';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /**
   * POST /api/orders (customers only)
   * -> 201 order | 400 invalid cart | 401 no token | 403 not a customer
   *    404 product unavailable | 409 not enough stock
   */
  @Roles(UserRole.CUSTOMER)
  @Post()
  checkout(@CurrentUser() user: JwtPayload, @Body() dto: CreateOrderDto): Promise<OrderResponse> {
    return this.orders.checkout(user.sub, dto);
  }
}
