import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Product } from '../products/product.entity';
import type { CreateOrderDto, OrderItemDto } from './dto/create-order.dto';
import { OrderItem } from './order-item.entity';
import { Order, OrderStatus } from './order.entity';
import {
  type AdminOrderResponse,
  type OrderResponse,
  toAdminOrderResponse,
  toOrderResponse,
} from './order.response';

/** The same product twice in the cart counts as one line with the summed quantity. */
export function mergeCartItems(items: OrderItemDto[]): Map<number, number> {
  const quantities = new Map<number, number>();
  for (const { productId, quantity } of items) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  return quantities;
}

/** Money is added in cents, so 0.1 + 0.2 never becomes 0.30000000000000004. */
const toCents = (euros: number) => Math.round(euros * 100);

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {}

  /**
   * US4 - simulated checkout. Everything happens in ONE transaction:
   * either every order is created and every stock is decreased, or nothing changes.
   * BR13: the cart is split into one order per association, in the order of the cart.
   */
  checkout(userId: number, dto: CreateOrderDto): Promise<OrderResponse[]> {
    const quantities = mergeCartItems(dto.items);
    const productIds = [...quantities.keys()];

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

      /** One group per association, in the order they first appear in the cart. */
      const groups = new Map<
        number,
        {
          association: Product['association'];
          cents: number;
          items: OrderItem[];
        }
      >();

      for (const [productId, quantity] of quantities) {
        const product = productsById.get(productId);

        // Unknown, or deactivated since it was added to the cart (UC6, flow 3b)
        if (!product) {
          throw new NotFoundException(`Product ${productId} is not available`);
        }
        // Not enough stock: the whole checkout is rejected (UC6, flow 3a)
        if (product.stock < quantity) {
          throw new ConflictException(
            `Not enough stock for "${product.name}" (requested ${quantity}, available ${product.stock})`,
          );
        }

        product.stock -= quantity;
        const group = groups.get(product.associationId) ?? {
          association: product.association,
          cents: 0,
          items: [],
        };
        groups.set(product.associationId, group);
        // BR3: the price comes from the database. BR7: it is frozen in the order line.
        group.cents += toCents(product.price) * quantity;
        group.items.push(
          manager.create(OrderItem, {
            productId: product.id,
            product,
            quantity,
            unitPrice: product.price,
          }),
        );
      }

      await manager.save(products);

      const orders: OrderResponse[] = [];
      for (const [associationId, group] of groups) {
        const order = await manager.save(
          manager.create(Order, {
            userId,
            associationId,
            association: group.association,
            // BR5: no real payment, the order is confirmed right away
            status: OrderStatus.CONFIRMED,
            totalAmount: group.cents / 100,
            items: group.items, // saved together with the order (cascade insert)
          }),
        );
        orders.push(toOrderResponse(order));
      }
      return orders;
    });
  }

  /** US8 + BR10: only the orders of this customer, newest first. */
  async findForUser(userId: number): Promise<OrderResponse[]> {
    const orders = await this.orders.find({
      where: { userId },
      relations: { association: true, items: { product: true } },
      order: { createdAt: 'DESC', id: 'DESC', items: { id: 'ASC' } },
    });
    return orders.map(toOrderResponse);
  }

  /** US9: every order with its customer, newest first. */
  async findAll(): Promise<AdminOrderResponse[]> {
    const orders = await this.orders.find({
      relations: { user: true, association: true, items: { product: true } },
      order: { createdAt: 'DESC', id: 'DESC', items: { id: 'ASC' } },
    });
    return orders.map(toAdminOrderResponse);
  }
}
