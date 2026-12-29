import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In, Repository } from 'typeorm';
import { MailService } from '../mail/mail.service';
import { orderReadyMail } from '../mail/order-ready.mail';
import { PaymentGateway } from '../payments/payment-gateway';
import { Payment, PaymentStatus } from '../payments/payment.entity';
import { StockAlertsService } from '../stock-alerts/stock-alerts.service';
import { ProductVariant } from '../products/product-variant.entity';
import { Product, ProductType } from '../products/product.entity';
import { isPastEvent } from '../products/products.service';
import { UserRole } from '../users/user.entity';
import type { Actor } from '../users/users.service';
import type { CreateOrderDto, OrderItemDto } from './dto/create-order.dto';
import { OrderItem } from './order-item.entity';
import { newPickupCode, normalizePickupCode } from './pickup-code';
import { Order, OrderStatus } from './order.entity';
import {
  type AdminOrderResponse,
  type OrderResponse,
  toAdminOrderResponse,
  toOrderResponse,
} from './order.response';

export interface CartLine {
  productId: number;
  variantId: number | null;
  quantity: number;
}

/**
 * The same product (and the same variant) twice in the cart counts as one line
 * with the summed quantity; two sizes of a product stay two lines.
 */
export function mergeCartItems(items: OrderItemDto[]): CartLine[] {
  const lines = new Map<string, CartLine>();
  for (const { productId, variantId, quantity } of items) {
    const key = `${productId}:${variantId ?? ''}`;
    const line = lines.get(key) ?? {
      productId,
      variantId: variantId ?? null,
      quantity: 0,
    };
    line.quantity += quantity;
    lines.set(key, line);
  }
  return [...lines.values()];
}

/**
 * BR14: the steps an order can go to from each status.
 * A customer may only cancel a CONFIRMED order; the staff may also cancel a READY one.
 */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.CONFIRMED]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.PICKED_UP, OrderStatus.CANCELLED],
  [OrderStatus.PICKED_UP]: [],
  [OrderStatus.CANCELLED]: [],
};

const RELATIONS = {
  association: true,
  items: { product: true },
  payments: true,
} as const;

/** Money is added in cents, so 0.1 + 0.2 never becomes 0.30000000000000004. */
const toCents = (euros: number) => Math.round(euros * 100);

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly payments: PaymentGateway,
    private readonly mail: MailService,
    private readonly stockAlerts: StockAlertsService,
  ) {}

  private readonly logger = new Logger(OrdersService.name);

  /**
   * US11 - simulated checkout. Everything happens in ONE transaction:
   * either every order is created and paid and every stock is decreased, or nothing changes.
   * BR13: the cart is split into one order per association, in the order of the cart.
   * BR15: the whole cart is charged once, after the stock check; a declined card (402)
   * rolls everything back. Each order keeps its share of the payment.
   */
  checkout(userId: number, dto: CreateOrderDto): Promise<OrderResponse[]> {
    const lines = mergeCartItems(dto.items);
    const productIds = [...new Set(lines.map((line) => line.productId))];

    return this.dataSource.transaction(async (manager) => {
      // SELECT ... FOR UPDATE: locks these rows until COMMIT, so two customers
      // can't both buy the last item at the same moment (BR4)
      const products = await manager.getRepository(Product).find({
        where: {
          id: In(productIds),
          isActive: true,
          association: { isActive: true },
        },
        relations: { association: true },
        lock: { mode: 'pessimistic_write' },
      });
      const productsById = new Map(
        products.map((product) => [product.id, product]),
      );
      // #118: their variants, locked too (each has its own stock, BR16)
      const variants = await manager.getRepository(ProductVariant).find({
        where: { productId: In(productIds) },
        lock: { mode: 'pessimistic_write' },
      });
      const soldVariants = new Set<ProductVariant>();

      /** One group per association, in the order they first appear in the cart. */
      const groups = new Map<
        number,
        {
          association: Product['association'];
          cents: number;
          items: OrderItem[];
        }
      >();

      for (const { productId, variantId, quantity } of lines) {
        const product = productsById.get(productId);

        // Unknown, or deactivated since it was added to the cart (UC4, flow 4b)
        if (!product) {
          throw new NotFoundException(`Product ${productId} is not available`);
        }
        // #123: no ticket for an event that has started
        if (isPastEvent(product)) {
          throw new ConflictException(
            `The event of "${product.name}" has already started`,
          );
        }
        const variant = pickVariant(product, variantId, variants);
        const name = variant
          ? `${product.name} (${variant.label})`
          : product.name;
        const available = variant ? variant.stock : product.stock;
        // Not enough stock: the whole checkout is rejected (UC4, flow 4a)
        if (available < quantity) {
          throw new ConflictException(
            `Not enough stock for "${name}" (requested ${quantity}, available ${available})`,
          );
        }

        if (variant) {
          variant.stock -= quantity;
          soldVariants.add(variant);
        }
        // With variants, the product stock is their sum (BR16): it goes down too
        product.stock = Math.max(0, product.stock - quantity);
        const unitPrice =
          (toCents(product.price) + toCents(variant?.priceDelta ?? 0)) / 100;
        const group = groups.get(product.associationId) ?? {
          association: product.association,
          cents: 0,
          items: [],
        };
        groups.set(product.associationId, group);
        // BR3: the price comes from the database. BR7: it is frozen in the order line.
        group.cents += toCents(unitPrice) * quantity;
        group.items.push(
          manager.create(OrderItem, {
            productId: product.id,
            product,
            variantId: variant?.id ?? null,
            variantLabel: variant?.label ?? null,
            quantity,
            unitPrice,
          }),
        );
      }

      let totalCents = 0;
      for (const group of groups.values()) totalCents += group.cents;
      // Throws before anything is written: the cart and the stock stay as they were
      const charge = this.payments.charge(dto.paymentToken, totalCents / 100);

      await manager.save(products);
      if (soldVariants.size > 0) await manager.save([...soldVariants]);

      const orders: OrderResponse[] = [];
      for (const [associationId, group] of groups) {
        // #123: tickets only, nothing to prepare: the order is READY at once,
        // and its pickup code is the ticket shown at the entrance (BR14)
        const ticketsOnly = group.items.every(
          (item) => item.product.type === ProductType.TICKET,
        );
        const order = await manager.save(
          manager.create(Order, {
            userId,
            associationId,
            association: group.association,
            // Paid: the order is confirmed right away (BR5, BR15)
            status: ticketsOnly ? OrderStatus.READY : OrderStatus.CONFIRMED,
            ...(ticketsOnly
              ? { readyAt: new Date(), pickupCode: newPickupCode() }
              : {}),
            totalAmount: group.cents / 100,
            items: group.items, // saved together with the order (cascade insert)
          }),
        );
        order.payments = [
          await manager.save(
            manager.create(Payment, {
              orderId: order.id,
              reference: charge.reference,
              brand: charge.brand,
              amount: order.totalAmount,
              status: PaymentStatus.PAID,
            }),
          ),
        ];
        orders.push(toOrderResponse(order));
      }
      return orders;
    });
  }

  /** #124: orders of the customer that are not finished yet (CONFIRMED or READY). */
  countOpenOrders(userId: number): Promise<number> {
    return this.orders.countBy({
      userId,
      status: In([OrderStatus.CONFIRMED, OrderStatus.READY]),
    });
  }

  /** US12 + BR10: only the orders of this customer, newest first. */
  async findForUser(userId: number): Promise<OrderResponse[]> {
    const orders = await this.orders.find({
      where: { userId },
      relations: RELATIONS,
      order: { createdAt: 'DESC', id: 'DESC', items: { id: 'ASC' } },
    });
    return orders.map(toOrderResponse);
  }

  /**
   * #89: one order with its customer, for its invoice. A customer only gets their own
   * order (404 otherwise, like cancel); a manager the orders of their association (403);
   * an admin any order.
   */
  async findForInvoice(
    orderId: number,
    actor: Actor,
  ): Promise<AdminOrderResponse> {
    const order = await this.orders.findOne({
      where: { id: orderId },
      relations: { user: true, ...RELATIONS },
      order: { items: { id: 'ASC' } },
    });
    if (
      !order ||
      (actor.role === UserRole.CUSTOMER && order.userId !== actor.id)
    ) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    if (
      actor.role === UserRole.MANAGER &&
      order.associationId !== ownAssociation(actor)
    ) {
      throw new ForbiddenException('This order belongs to another association');
    }
    return toAdminOrderResponse(order);
  }

  /**
   * US26: orders with their customer, newest first.
   * An admin sees every order, a manager those of their association (BR12).
   */
  async findForStaff(actor: Actor): Promise<AdminOrderResponse[]> {
    const orders = await this.orders.find({
      where:
        actor.role === UserRole.ADMIN
          ? {}
          : { associationId: ownAssociation(actor) },
      relations: { user: true, ...RELATIONS },
      order: { createdAt: 'DESC', id: 'DESC', items: { id: 'ASC' } },
    });
    return orders.map(toAdminOrderResponse);
  }

  /**
   * BR14: a customer cancels their own order while it is still CONFIRMED.
   * The stock comes back. Someone else's order is "not found" (no information leak).
   */
  async cancelByCustomer(
    userId: number,
    orderId: number,
  ): Promise<OrderResponse> {
    const cancelled = await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, orderId);
      if (order.userId !== userId) {
        throw new NotFoundException(`Order ${orderId} not found`);
      }
      if (order.status !== OrderStatus.CONFIRMED) {
        throw new ConflictException(
          'Only a confirmed order can be cancelled; ask the association',
        );
      }
      return this.applyStatus(manager, order, OrderStatus.CANCELLED);
    });
    this.stockCameBack(cancelled);
    return cancelled;
  }

  /** #125: the stock of a cancelled order is back: tell who waited for it. */
  private stockCameBack(order: OrderResponse): void {
    void this.stockAlerts.notifyBackInStock(
      order.items.map((item) => item.productId),
    );
  }

  /**
   * BR14: the association moves its order to the next step
   * (an admin can do it for any association, a manager only for theirs).
   */
  async changeStatus(
    orderId: number,
    status: OrderStatus,
    actor: Actor,
  ): Promise<OrderResponse> {
    const updated = await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, orderId);
      if (
        actor.role !== UserRole.ADMIN &&
        order.associationId !== ownAssociation(actor)
      ) {
        throw new ForbiddenException(
          'This order belongs to another association',
        );
      }
      if (!NEXT_STATUSES[order.status].includes(status)) {
        throw new ConflictException(
          `An order cannot go from ${order.status} to ${status}`,
        );
      }
      return this.applyStatus(manager, order, status);
    });
    // #112: once committed, the customer is told; the email never blocks the answer
    if (status === OrderStatus.READY) {
      void this.notifyReady(orderId);
    }
    if (status === OrderStatus.CANCELLED) this.stockCameBack(updated);
    return updated;
  }

  /** #112: emails the customer that their order is READY. Never throws. */
  async notifyReady(orderId: number): Promise<boolean> {
    try {
      const order = await this.orders.findOne({
        where: { id: orderId },
        relations: { user: true, ...RELATIONS },
        order: { items: { id: 'ASC' } },
      });
      if (!order || order.user.deletedAt) return false;
      return await this.mail.send(
        orderReadyMail(toAdminOrderResponse(order), order.pickupCode),
      );
    } catch (error) {
      this.logger.warn(
        `Ready email of order ${orderId} not sent: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  /**
   * #119: the association hands a READY order over to its customer, who shows its
   * pickup code (QR code). Only the orders of the actor's association (all for an
   * admin) are searched: a code of another association is "not found".
   */
  pickUp(code: string, actor: Actor): Promise<OrderResponse> {
    const pickupCode = normalizePickupCode(code);
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.getRepository(Order).findOne({
        where: {
          pickupCode,
          status: OrderStatus.READY,
          ...(actor.role === UserRole.ADMIN
            ? {}
            : { associationId: ownAssociation(actor) }),
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) {
        throw new NotFoundException('No order ready with this pickup code');
      }
      return this.applyStatus(manager, order, OrderStatus.PICKED_UP);
    });
  }

  /** Reads the order and locks its row until the end of the transaction. */
  private async lockOrder(
    manager: EntityManager,
    orderId: number,
  ): Promise<Order> {
    const order = await manager.getRepository(Order).findOne({
      where: { id: orderId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    return order;
  }

  /** Saves the new status and its date; a cancelled order gives its stock back. */
  private async applyStatus(
    manager: EntityManager,
    order: Order,
    status: OrderStatus,
  ): Promise<OrderResponse> {
    const now = new Date();
    const changes: Partial<Order> = { status };
    if (status === OrderStatus.READY) {
      changes.readyAt = now;
      changes.pickupCode = newPickupCode(); // #119
    }
    if (status === OrderStatus.PICKED_UP) changes.pickedUpAt = now;
    if (status === OrderStatus.CANCELLED) {
      changes.cancelledAt = now;
      // BR15: a cancelled order is refunded (simulated: nothing to call)
      await manager.update(
        Payment,
        { orderId: order.id, status: PaymentStatus.PAID },
        { status: PaymentStatus.REFUNDED, refundedAt: now },
      );
      const items = await manager
        .getRepository(OrderItem)
        .findBy({ orderId: order.id });
      for (const item of items) {
        await manager.increment(
          Product,
          { id: item.productId },
          'stock',
          item.quantity,
        );
        // #118: the size comes back too (if it still exists, BR16)
        if (item.variantId) {
          await manager.increment(
            ProductVariant,
            { id: item.variantId },
            'stock',
            item.quantity,
          );
        }
      }
    }
    await manager.update(Order, { id: order.id }, changes);

    const updated = await manager.getRepository(Order).findOneOrFail({
      where: { id: order.id },
      relations: RELATIONS,
      order: { items: { id: 'ASC' } },
    });
    return toOrderResponse(updated);
  }
}

/**
 * #118: the variant bought for this cart line. A product with active variants
 * needs one of them (400 without, 404 for an unknown or removed one); a product
 * without variants takes none (404).
 */
function pickVariant(
  product: Product,
  variantId: number | null,
  variants: ProductVariant[],
): ProductVariant | null {
  const active = variants.filter(
    (v) => v.productId === product.id && v.isActive,
  );
  if (variantId === null) {
    if (active.length > 0) {
      throw new BadRequestException(
        `Choose a size or colour of "${product.name}"`,
      );
    }
    return null;
  }
  const variant = active.find((v) => v.id === variantId);
  if (!variant) {
    throw new NotFoundException(
      `Variant ${variantId} of "${product.name}" is not available`,
    );
  }
  return variant;
}

/** A manager without association cannot exist (DB check, BR11); refuse anyway. */
function ownAssociation(actor: Actor): number {
  if (actor.associationId === null) {
    throw new ForbiddenException('You do not manage any association');
  }
  return actor.associationId;
}
