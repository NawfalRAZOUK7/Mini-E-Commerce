import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { toOrdersCsv } from './orders-csv';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { buildInvoice, invoiceNumber } from '../invoices/invoice';
import {
  ordersCancelled,
  ordersPlaced,
  paymentsDeclined,
  revenueEuros,
} from '../monitoring/metrics';
import { PaymentDeclinedException } from '../payments/payment-gateway';
import { UserRole } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { PickupDto } from './dto/pickup.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrderStatus } from './order.entity';
import type { AdminOrderResponse, OrderResponse } from './order.response';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly users: UsersService,
  ) {}

  /**
   * POST /api/orders (customers only)
   * -> 201 one paid order per association of the cart (BR13, BR15) | 400 invalid cart or token
   *    401 no token | 402 payment declined | 403 not a customer | 404 product unavailable
   *    409 not enough stock
   */
  @Roles(UserRole.CUSTOMER)
  @Post()
  async checkout(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderResponse[]> {
    let orders: OrderResponse[];
    try {
      orders = await this.orders.checkout(user.sub, dto);
    } catch (e) {
      if (e instanceof PaymentDeclinedException) paymentsDeclined.inc();
      throw e;
    }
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

  /**
   * GET /api/orders -> 200 orders with their customer, newest first:
   * all for an admin, those of their association for a manager
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get()
  async findAll(
    @CurrentUser() user: JwtPayload,
  ): Promise<AdminOrderResponse[]> {
    return this.orders.findForStaff(await this.users.findActor(user.sub));
  }

  /**
   * GET /api/orders/export -> 200 CSV file of the same orders as GET /orders (#83)
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get('export')
  async export(@CurrentUser() user: JwtPayload): Promise<StreamableFile> {
    const orders = await this.orders.findForStaff(
      await this.users.findActor(user.sub),
    );
    const day = new Date().toISOString().slice(0, 10);
    return new StreamableFile(Buffer.from(toOrdersCsv(orders), 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="commandes-${day}.csv"`,
    });
  }

  /**
   * GET /api/orders/:id/invoice -> 200 PDF file (#89)
   * 404 unknown, or another customer's order | 403 a manager of another association
   */
  @Roles(UserRole.CUSTOMER, UserRole.MANAGER, UserRole.ADMIN)
  @Get(':id/invoice')
  async invoice(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<StreamableFile> {
    const order = await this.orders.findForInvoice(
      id,
      await this.users.findActor(user.sub),
    );
    return new StreamableFile(buildInvoice(order), {
      type: 'application/pdf',
      disposition: `attachment; filename="${invoiceNumber(order)}.pdf"`,
    });
  }

  /**
   * PATCH /api/orders/:id/cancel (customers) -> 200 cancelled order, stock given back
   * 404 unknown or not mine | 409 not CONFIRMED any more (BR14)
   */
  @Roles(UserRole.CUSTOMER)
  @Patch(':id/cancel')
  async cancel(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<OrderResponse> {
    const order = await this.orders.cancelByCustomer(user.sub, id);
    ordersCancelled.inc();
    return order;
  }

  /**
   * POST /api/orders/pickup { code } (admin, manager) -> 200 order PICKED_UP (#119)
   * | 400 not a code | 404 no READY order of my association with this code
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post('pickup')
  @HttpCode(HttpStatus.OK)
  async pickUp(
    @CurrentUser() user: JwtPayload,
    @Body() dto: PickupDto,
  ): Promise<OrderResponse> {
    return this.orders.pickUp(dto.code, await this.users.findActor(user.sub));
  }

  /**
   * PATCH /api/orders/:id/status { status: READY | PICKED_UP | CANCELLED } (admin, manager)
   * -> 200 order | 400 unknown status | 403 another association | 404 | 409 step not allowed (BR14)
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(':id/status')
  async changeStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
  ): Promise<OrderResponse> {
    const order = await this.orders.changeStatus(
      id,
      dto.status,
      await this.users.findActor(user.sub),
    );
    if (dto.status === OrderStatus.CANCELLED) ordersCancelled.inc();
    return order;
  }
}
