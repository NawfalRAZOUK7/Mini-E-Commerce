import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import type { Product } from '../products/product.entity';
import { type Order, OrderStatus } from './order.entity';
import { mergeCartItems, OrdersService } from './orders.service';

/**
 * Unit tests of the checkout rules. The database is faked:
 * - dataSource.transaction(work) just runs work(manager)
 * - manager.save returns what it receives (the order gets id 42)
 * Rolling back is MySQL's job; here we check that nothing is SAVED when the order is refused.
 */

function aProduct(overrides: Partial<Product>): Product {
  return {
    id: 1,
    name: 'Product',
    description: null,
    price: 1,
    stock: 10,
    imageUrl: null,
    isActive: true,
    createdAt: new Date('2026-11-01'),
    updatedAt: new Date('2026-11-01'),
    ...overrides,
  } as Product;
}

describe('mergeCartItems', () => {
  it('adds up the quantities of the same product', () => {
    const merged = mergeCartItems([
      { productId: 3, quantity: 1 },
      { productId: 1, quantity: 2 },
      { productId: 3, quantity: 4 },
    ]);
    expect([...merged]).toEqual([
      [3, 5],
      [1, 2],
    ]);
  });
});

describe('OrdersService', () => {
  let productsInDb: Product[];
  let find: jest.Mock;
  let manager: { getRepository: jest.Mock; create: jest.Mock; save: jest.Mock };
  let ordersRepository: { find: jest.Mock };
  let service: OrdersService;

  beforeEach(() => {
    productsInDb = [
      aProduct({ id: 1, name: 'Sweat BDE', price: 32.5, stock: 25 }),
      aProduct({ id: 3, name: 'Mug UPPA', price: 8, stock: 60 }),
      aProduct({ id: 7, name: 'Sticker', price: 0.1, stock: 100 }),
      aProduct({ id: 8, name: 'Badge', price: 0.2, stock: 100 }),
      aProduct({
        id: 9,
        name: 'Old poster',
        price: 5,
        stock: 10,
        isActive: false,
      }),
    ];
    // Like the real query: inactive products are never returned
    find = jest.fn(() =>
      Promise.resolve(productsInDb.filter((product) => product.isActive)),
    );
    manager = {
      getRepository: jest.fn(() => ({ find })),
      create: jest.fn((_entity: unknown, data: object) => ({ ...data })),
      save: jest.fn((entity: object) =>
        Promise.resolve(
          Array.isArray(entity)
            ? entity
            : { id: 42, createdAt: new Date('2026-11-18'), ...entity },
        ),
      ),
    };
    const dataSource = {
      transaction: jest.fn((work: (m: typeof manager) => Promise<unknown>) =>
        work(manager),
      ),
    };
    ordersRepository = { find: jest.fn() };
    service = new OrdersService(
      dataSource as unknown as DataSource,
      ordersRepository as unknown as Repository<Order>,
    );
  });

  describe('checkout (US4)', () => {
    it('computes the total from the database prices (BR3) and freezes them in the lines (BR7)', async () => {
      const order = await service.checkout(2, {
        items: [
          { productId: 1, quantity: 2 },
          { productId: 3, quantity: 1 },
        ],
      });

      expect(order.totalAmount).toBe(73); // 2 x 32.50 + 1 x 8
      expect(order.items).toEqual([
        { productId: 1, name: 'Sweat BDE', quantity: 2, unitPrice: 32.5 },
        { productId: 3, name: 'Mug UPPA', quantity: 1, unitPrice: 8 },
      ]);
    });

    it('confirms the order right away, for the logged-in customer (BR5)', async () => {
      await service.checkout(2, { items: [{ productId: 3, quantity: 1 }] });

      const savedOrder = manager.save.mock.calls[1][0];
      expect(savedOrder).toMatchObject({
        userId: 2,
        status: OrderStatus.CONFIRMED,
      });
    });

    it('decreases the stock of every product and saves it (BR4)', async () => {
      await service.checkout(2, {
        items: [
          { productId: 1, quantity: 2 },
          { productId: 3, quantity: 5 },
        ],
      });

      expect(productsInDb.find((p) => p.id === 1)?.stock).toBe(23);
      expect(productsInDb.find((p) => p.id === 3)?.stock).toBe(55);
      expect(manager.save).toHaveBeenCalledTimes(2); // the products, then the order
    });

    it('locks the product rows until the end of the transaction (SELECT ... FOR UPDATE)', async () => {
      await service.checkout(2, { items: [{ productId: 3, quantity: 1 }] });

      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
    });

    it('merges the same product sent twice into one line', async () => {
      const order = await service.checkout(2, {
        items: [
          { productId: 3, quantity: 1 },
          { productId: 3, quantity: 2 },
        ],
      });

      expect(order.items).toHaveLength(1);
      expect(order.items[0].quantity).toBe(3);
      expect(order.totalAmount).toBe(24);
    });

    it('adds money in cents: 0.10 + 0.20 is exactly 0.30', async () => {
      const order = await service.checkout(2, {
        items: [
          { productId: 7, quantity: 1 },
          { productId: 8, quantity: 1 },
        ],
      });

      expect(order.totalAmount).toBe(0.3);
    });

    it('rejects the order with 409 when the stock is too low, and saves nothing', async () => {
      await expect(
        service.checkout(2, { items: [{ productId: 1, quantity: 26 }] }),
      ).rejects.toThrow(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('rejects the WHOLE order if only one of its products lacks stock', async () => {
      await expect(
        service.checkout(2, {
          items: [
            { productId: 3, quantity: 1 }, // fine
            { productId: 1, quantity: 99 }, // too many
          ],
        }),
      ).rejects.toThrow(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('rejects an unknown product with 404, and saves nothing', async () => {
      await expect(
        service.checkout(2, { items: [{ productId: 999, quantity: 1 }] }),
      ).rejects.toThrow(NotFoundException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('rejects a deactivated product with 404 (UC6, flow 3b)', async () => {
      await expect(
        service.checkout(2, { items: [{ productId: 9, quantity: 1 }] }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findForUser (US8)', () => {
    it("only asks for the customer's own orders, newest first (BR10)", async () => {
      ordersRepository.find.mockResolvedValue([]);

      await service.findForUser(2);

      expect(ordersRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 2 },
          order: expect.objectContaining({ createdAt: 'DESC' }),
        }),
      );
    });
  });
});
