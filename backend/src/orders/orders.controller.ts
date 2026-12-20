import { Body, Controller, Get, Post } from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ordersPlaced, revenueEuros } from '../monitoring/metrics';
import { UserRole } from '../users/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import type { AdminOrderResponse, OrderResponse } from './order.response';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /**
   * POST /api/orders (customers only)
   * -> 201 one order per association of the cart (BR13) | 400 invalid cart | 401 no token
   *    403 not a customer | 404 product unavailable | 409 not enough stock
   */
  @Roles(UserRole.CUSTOMER)
  @Post()
  async checkout(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderResponse[]> {
    const orders = await this.orders.checkout(user.sub, dto);
    // Counted only once the transaction is committed
    for (const order of orders) {
      ordersPlaced.inc();
      revenueEuros.inc(order.totalAmount);
    }
    return orders;
  }

  /** GET /api/orders/me -> 200 my orders, newest first (customers only) */
  @Roles(UserRole.CUSTOMER)
  @Get('me')
  myOrders(@CurrentUser() user: JwtPayload): Promise<OrderResponse[]> {
    return this.orders.findForUser(user.sub);
  }

  /** GET /api/orders -> 200 all orders with their customer (admins only) */
  @Roles(UserRole.ADMIN)
  @Get()
  findAll(): Promise<AdminOrderResponse[]> {
    return this.orders.findAll();
  }
}
