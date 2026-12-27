import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import { Product } from '../products/product.entity';
import { ProductVariant } from '../products/product-variant.entity';
import { UserRole } from '../users/user.entity';
import type { Actor } from '../users/users.service';
import { OrderItem } from './order-item.entity';
import { Order, OrderStatus } from './order.entity';
import type { MailService } from '../mail/mail.service';
import type { StockAlertsService } from '../stock-alerts/stock-alerts.service';
import { PaymentGateway } from '../payments/payment-gateway';
import { Payment, PaymentStatus } from '../payments/payment.entity';
import { NEXT_STATUSES, OrdersService } from './orders.service';

/**
 * BR14: status changes and cancellation. The transaction manager is faked:
 * it keeps one order in memory and records the stock given back.
 */

const admin: Actor = { id: 1, role: UserRole.ADMIN, associationId: null };
const bdeManager: Actor = { id: 2, role: UserRole.MANAGER, associationId: 1 };
const bdsManager: Actor = { id: 3, role: UserRole.MANAGER, associationId: 2 };

describe('OrdersService – statuses (BR14)', () => {
  let order: Order;
  let increments: { productId: number; quantity: number }[];
  let variantIncrements: { variantId: number; quantity: number }[];
  let items: OrderItem[];
  let updates: Partial<Order>[];
  let refunds: object[];
  let findOrder: jest.Mock;
  let service: OrdersService;
  let mail: { send: jest.Mock };
  let stockAlerts: { notifyBackInStock: jest.Mock };

  beforeEach(() => {
    order = {
      id: 42,
      userId: 7,
      associationId: 1,
      status: OrderStatus.CONFIRMED,
      totalAmount: 16,
      createdAt: new Date('2026-12-20'),
      readyAt: null,
      pickedUpAt: null,
      cancelledAt: null,
    } as Order;
    increments = [];
    variantIncrements = [];
    updates = [];
    refunds = [];

    items = [
      { orderId: 42, productId: 3, variantId: null, quantity: 2 },
      { orderId: 42, productId: 5, variantId: null, quantity: 1 },
    ] as OrderItem[];

    findOrder = jest.fn(() => Promise.resolve(order));
    const manager = {
      getRepository: jest.fn((entity: unknown) =>
        entity === OrderItem
          ? { findBy: jest.fn(() => Promise.resolve(items)) }
          : {
              findOne: findOrder,
              findOneOrFail: jest.fn(() =>
                Promise.resolve(
                  Object.assign({}, order, {
                    association: {
                      id: 1,
                      name: 'BDE Sciences',
                      slug: 'bde-sciences',
                      initials: 'BDE',
                      pickupLocation: null,
                    },
                    items: [],
                  }),
                ),
              ),
            },
      ),
      increment: jest.fn(
        (
          entity: unknown,
          where: { id: number },
          _column: string,
          by: number,
        ) => {
          if (entity === ProductVariant) {
            variantIncrements.push({ variantId: where.id, quantity: by });
          } else {
            expect(entity).toBe(Product);
            increments.push({ productId: where.id, quantity: by });
          }
          return Promise.resolve();
        },
      ),
      update: jest.fn(
        (entity: unknown, where: object, changes: Partial<Order>) => {
          if (entity === Payment) {
            refunds.push({ where, changes });
            return Promise.resolve();
          }
          updates.push(changes);
          Object.assign(order, changes);
          return Promise.resolve();
        },
      ),
    };
    const dataSource = {
      transaction: jest.fn((work: (m: typeof manager) => Promise<unknown>) =>
        work(manager),
      ),
    };
    mail = { send: jest.fn().mockResolvedValue(true) };
    stockAlerts = { notifyBackInStock: jest.fn().mockResolvedValue(0) };
    service = new OrdersService(
      dataSource as unknown as DataSource,
      {} as Repository<Order>,
      new PaymentGateway(),
      mail as unknown as MailService,
      stockAlerts as unknown as StockAlertsService,
    );
  });

  it('only allows the steps of the lifecycle', () => {
    expect(NEXT_STATUSES[OrderStatus.CONFIRMED]).toEqual([
      OrderStatus.READY,
      OrderStatus.CANCELLED,
    ]);
    expect(NEXT_STATUSES[OrderStatus.READY]).toEqual([
      OrderStatus.PICKED_UP,
      OrderStatus.CANCELLED,
    ]);
    expect(NEXT_STATUSES[OrderStatus.PICKED_UP]).toEqual([]);
    expect(NEXT_STATUSES[OrderStatus.CANCELLED]).toEqual([]);
  });

  describe('cancelByCustomer', () => {
    it('cancels a confirmed order of the customer and gives the stock back', async () => {
      const result = await service.cancelByCustomer(7, 42);

      expect(result.status).toBe(OrderStatus.CANCELLED);
      expect(result.cancelledAt).toBeInstanceOf(Date);
      expect(increments).toEqual([
        { productId: 3, quantity: 2 },
        { productId: 5, quantity: 1 },
      ]);
      // #125: who waited for these products is told
      expect(stockAlerts.notifyBackInStock).toHaveBeenCalledWith(
        result.items.map((item) => item.productId),
      );
    });

    it('gives the stock back to the size bought too (#118)', async () => {
      items[0]!.variantId = 11;

      await service.cancelByCustomer(7, 42);

      expect(increments).toHaveLength(2);
      expect(variantIncrements).toEqual([{ variantId: 11, quantity: 2 }]);
    });

    it('refunds the payment of the cancelled order (BR15)', async () => {
      await service.cancelByCustomer(7, 42);

      expect(refunds).toEqual([
        {
          where: { orderId: 42, status: PaymentStatus.PAID },
          changes: {
            status: PaymentStatus.REFUNDED,
            refundedAt: expect.any(Date) as Date,
          },
        },
      ]);
    });

    it("answers 404 for someone else's order", async () => {
      await expect(service.cancelByCustomer(8, 42)).rejects.toThrow(
        NotFoundException,
      );
      expect(updates).toEqual([]);
    });

    it('refuses once the association has prepared the order (409)', async () => {
      order.status = OrderStatus.READY;

      await expect(service.cancelByCustomer(7, 42)).rejects.toThrow(
        ConflictException,
      );
      expect(increments).toEqual([]);
      expect(refunds).toEqual([]);
    });
  });

  describe('changeStatus', () => {
    it('marks the order ready, then picked up, with the date of each step', async () => {
      const notify = jest.spyOn(service, 'notifyReady').mockResolvedValue(true);
      const ready = await service.changeStatus(
        42,
        OrderStatus.READY,
        bdeManager,
      );
      expect(ready.status).toBe(OrderStatus.READY);
      expect(ready.readyAt).toBeInstanceOf(Date);
      // #119: a pickup code comes with the READY status, for the customer only
      expect(updates[0]?.pickupCode).toMatch(/^[A-Z2-9]{6}$/);
      expect(ready.pickupCode).toBe(updates[0]?.pickupCode);
      // #112: the email is sent after the change, it never blocks it
      expect(notify).toHaveBeenCalledWith(42);

      const done = await service.changeStatus(
        42,
        OrderStatus.PICKED_UP,
        bdeManager,
      );
      expect(done.status).toBe(OrderStatus.PICKED_UP);
      expect(done.pickedUpAt).toBeInstanceOf(Date);
      expect(increments).toEqual([]);
    });

    it('refuses to skip a step or to go back (409)', async () => {
      await expect(
        service.changeStatus(42, OrderStatus.PICKED_UP, admin),
      ).rejects.toThrow(ConflictException);

      order.status = OrderStatus.PICKED_UP;
      await expect(
        service.changeStatus(42, OrderStatus.CANCELLED, admin),
      ).rejects.toThrow(ConflictException);
      expect(updates).toEqual([]);
    });

    it('lets the staff cancel a ready order and gives the stock back', async () => {
      order.status = OrderStatus.READY;

      await service.changeStatus(42, OrderStatus.CANCELLED, bdeManager);

      expect(order.status).toBe(OrderStatus.CANCELLED);
      expect(increments).toHaveLength(2);
    });

    it('refuses a manager of another association (403), but not an admin', async () => {
      await expect(
        service.changeStatus(42, OrderStatus.READY, bdsManager),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.changeStatus(42, OrderStatus.READY, admin),
      ).resolves.toMatchObject({ status: OrderStatus.READY });
    });
  });

  describe('pickUp (#119)', () => {
    beforeEach(() => {
      order.status = OrderStatus.READY;
      order.pickupCode = 'K7M2QX';
    });

    it('hands over the ready order of the code, for its association', async () => {
      const done = await service.pickUp(' k7m 2qx ', bdeManager);

      expect(findOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            pickupCode: 'K7M2QX',
            status: OrderStatus.READY,
            associationId: 1,
          },
        }),
      );
      expect(done.status).toBe(OrderStatus.PICKED_UP);
      expect(done.pickedUpAt).toBeInstanceOf(Date);
    });

    it('searches every association for an admin', async () => {
      await service.pickUp('K7M2QX', admin);

      expect(findOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { pickupCode: 'K7M2QX', status: OrderStatus.READY },
        }),
      );
    });

    it('answers 404 for an unknown code, or one of another association', async () => {
      findOrder.mockResolvedValue(null);

      await expect(service.pickUp('AAAAAA', bdsManager)).rejects.toThrow(
        NotFoundException,
      );
      expect(updates).toEqual([]);
    });
  });
});
