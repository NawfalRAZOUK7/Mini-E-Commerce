import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import type { Association } from '../associations/association.entity';
import { type Product, ProductType } from '../products/product.entity';
import { ProductVariant } from '../products/product-variant.entity';
import { type Order, OrderStatus } from './order.entity';
import { UserRole } from '../users/user.entity';
import type { MailService } from '../mail/mail.service';
import type { StockAlertsService } from '../stock-alerts/stock-alerts.service';
import { PaymentGateway } from '../payments/payment-gateway';
import { mergeCartItems, OrdersService } from './orders.service';

/**
 * Unit tests of the checkout rules. The database is faked:
 * - dataSource.transaction(work) just runs work(manager)
 * - manager.save returns what it receives (the order gets id 42)
 * Rolling back is MySQL's job; here we check that nothing is SAVED when the order is refused.
 */

const bde = {
  id: 1,
  name: 'BDE Sciences',
  slug: 'bde-sciences',
  initials: 'BDE',
  pickupLocation: 'Local du BDE',
} as Association;
const bds = {
  id: 2,
  name: 'BDS Anglet',
  slug: 'bds-anglet',
  initials: 'BDS',
  pickupLocation: 'Gymnase',
} as Association;

function aProduct(overrides: Partial<Product>): Product {
  return {
    id: 1,
    associationId: bde.id,
    association: bde,
    name: 'Product',
    description: null,
    price: 1,
    stock: 10,
    imageUrl: null,
    isActive: true,
    type: ProductType.ITEM,
    eventStartsAt: null,
    eventPlace: null,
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
    expect(merged).toEqual([
      { productId: 3, variantId: null, quantity: 5 },
      { productId: 1, variantId: null, quantity: 2 },
    ]);
  });

  it('keeps two sizes of a product apart (#118)', () => {
    const merged = mergeCartItems([
      { productId: 3, variantId: 1, quantity: 1 },
      { productId: 3, variantId: 2, quantity: 1 },
      { productId: 3, variantId: 1, quantity: 2 },
    ]);
    expect(merged).toEqual([
      { productId: 3, variantId: 1, quantity: 3 },
      { productId: 3, variantId: 2, quantity: 1 },
    ]);
  });
});

describe('OrdersService', () => {
  let productsInDb: Product[];
  let variantsInDb: ProductVariant[];
  let find: jest.Mock;
  let manager: { getRepository: jest.Mock; create: jest.Mock; save: jest.Mock };
  let ordersRepository: { find: jest.Mock; findOne: jest.Mock };
  let service: OrdersService;
  let mail: { send: jest.Mock };
  let stockAlerts: { notifyBackInStock: jest.Mock };

  beforeEach(() => {
    productsInDb = [
      aProduct({ id: 1, name: 'Sweat BDE', price: 32.5, stock: 25 }),
      aProduct({ id: 3, name: 'Mug UPPA', price: 8, stock: 60 }),
      aProduct({ id: 7, name: 'Sticker', price: 0.1, stock: 100 }),
      aProduct({ id: 8, name: 'Badge', price: 0.2, stock: 100 }),
      aProduct({
        id: 10,
        name: 'Gourde',
        price: 18,
        stock: 30,
        associationId: bds.id,
        association: bds,
      }),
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
    variantsInDb = [];
    const findVariants = jest.fn(() => Promise.resolve(variantsInDb));
    manager = {
      getRepository: jest.fn((entity: unknown) =>
        entity === ProductVariant ? { find: findVariants } : { find },
      ),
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
    ordersRepository = { find: jest.fn(), findOne: jest.fn() };
    mail = { send: jest.fn().mockResolvedValue(true) };
    stockAlerts = { notifyBackInStock: jest.fn().mockResolvedValue(0) };
    service = new OrdersService(
      dataSource as unknown as DataSource,
      ordersRepository as unknown as Repository<Order>,
      new PaymentGateway(),
      mail as unknown as MailService,
      stockAlerts as unknown as StockAlertsService,
    );
  });

  describe('checkout of a product with sizes (#118, BR16)', () => {
    function aVariant(overrides: Partial<ProductVariant>): ProductVariant {
      return {
        productId: 1,
        priceDelta: 0,
        stock: 10,
        isActive: true,
        ...overrides,
      } as ProductVariant;
    }

    beforeEach(() => {
      variantsInDb = [
        aVariant({ id: 11, label: 'M', stock: 10 }),
        aVariant({ id: 12, label: 'XL', stock: 2, priceDelta: 2.5 }),
        aVariant({ id: 13, label: 'XXL', isActive: false }),
      ];
      productsInDb[0]!.stock = 12; // 10 M + 2 XL
    });

    it('sells the chosen size at its price and decreases its stock', async () => {
      const [order] = await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [
          { productId: 1, variantId: 12, quantity: 2 },
          { productId: 1, variantId: 11, quantity: 1 },
        ],
      });

      expect(order.items).toEqual([
        {
          productId: 1,
          variantId: 12,
          variantLabel: 'XL',
          name: 'Sweat BDE',
          quantity: 2,
          unitPrice: 35,
          event: null,
        },
        {
          productId: 1,
          variantId: 11,
          variantLabel: 'M',
          name: 'Sweat BDE',
          quantity: 1,
          unitPrice: 32.5,
          event: null,
        },
      ]);
      expect(order.totalAmount).toBe(102.5);
      expect(variantsInDb.map((v) => v.stock)).toEqual([9, 0, 10]);
      expect(productsInDb[0]!.stock).toBe(9);
    });

    it('asks for a size when the product has some (400)', async () => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 1, quantity: 1 }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it.each([
      ['a removed size', 13],
      ['a size of another product', 99],
    ])('refuses %s (404)', async (_case, variantId) => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 1, variantId, quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('refuses a size for a product without sizes (404)', async () => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 3, variantId: 11, quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('checks the stock of the size, not of the product (409)', async () => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 1, variantId: 12, quantity: 3 }],
        }),
      ).rejects.toThrow('Not enough stock for "Sweat BDE (XL)"');
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('checkout of tickets (#123)', () => {
    const gala = (startsAt: Date) =>
      aProduct({
        id: 20,
        name: 'Place Gala',
        price: 25,
        stock: 120,
        type: ProductType.TICKET,
        eventStartsAt: startsAt,
        eventPlace: 'Casino de Biarritz',
      });
    const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000);

    it('gives a ticket-only order its pickup code at once (READY)', async () => {
      productsInDb.push(gala(tomorrow()));

      const [order] = await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [{ productId: 20, quantity: 2 }],
      });

      expect(order.status).toBe(OrderStatus.READY);
      expect(order.pickupCode).toMatch(/^[A-Z0-9]{6}$/);
      expect(order.readyAt).toBeInstanceOf(Date);
      expect(order.items[0]!.event).toEqual({
        startsAt: expect.any(Date),
        place: 'Casino de Biarritz',
      });
    });

    it('keeps an order with an item to prepare CONFIRMED', async () => {
      productsInDb.push(gala(tomorrow()));

      const [order] = await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [
          { productId: 20, quantity: 1 },
          { productId: 3, quantity: 1 },
        ],
      });

      expect(order.status).toBe(OrderStatus.CONFIRMED);
      expect(order.pickupCode).toBeNull();
    });

    it('refuses a ticket once its event has started, and sells nothing', async () => {
      productsInDb.push(gala(new Date(Date.now() - 60_000)));

      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 20, quantity: 1 }],
        }),
      ).rejects.toThrow('The event of "Place Gala" has already started');
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('checkout (US11)', () => {
    it('computes the total from the database prices (BR3) and freezes them in the lines (BR7)', async () => {
      const [order] = await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [
          { productId: 1, quantity: 2 },
          { productId: 3, quantity: 1 },
        ],
      });

      expect(order.totalAmount).toBe(73); // 2 x 32.50 + 1 x 8
      expect(order.items).toEqual([
        {
          productId: 1,
          variantId: null,
          variantLabel: null,
          name: 'Sweat BDE',
          quantity: 2,
          unitPrice: 32.5,
          event: null,
        },
        {
          productId: 3,
          variantId: null,
          variantLabel: null,
          name: 'Mug UPPA',
          quantity: 1,
          unitPrice: 8,
          event: null,
        },
      ]);
    });

    it('confirms the order right away, for the logged-in customer (BR5)', async () => {
      await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [{ productId: 3, quantity: 1 }],
      });

      const savedOrder = manager.save.mock.calls[1][0];
      expect(savedOrder).toMatchObject({
        userId: 2,
        associationId: bde.id,
        status: OrderStatus.CONFIRMED,
      });
    });

    it('decreases the stock of every product and saves it (BR4)', async () => {
      await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [
          { productId: 1, quantity: 2 },
          { productId: 3, quantity: 5 },
        ],
      });

      expect(productsInDb.find((p) => p.id === 1)?.stock).toBe(23);
      expect(productsInDb.find((p) => p.id === 3)?.stock).toBe(55);
      expect(manager.save).toHaveBeenCalledTimes(3); // the products, the order, its payment
    });

    it('only sells active products of active associations', async () => {
      await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [{ productId: 3, quantity: 1 }],
      });

      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            association: { isActive: true },
          }),
        }),
      );
    });

    it('splits the cart into one order per association, in the cart order (BR13)', async () => {
      const orders = await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [
          { productId: 10, quantity: 1 }, // BDS
          { productId: 1, quantity: 1 }, // BDE
          { productId: 3, quantity: 2 }, // BDE
        ],
      });

      expect(orders).toHaveLength(2);
      expect(orders.map((order) => order.association.slug)).toEqual([
        'bds-anglet',
        'bde-sciences',
      ]);
      expect(orders[0].totalAmount).toBe(18);
      expect(orders[0].items.map((item) => item.name)).toEqual(['Gourde']);
      expect(orders[1].totalAmount).toBe(48.5); // 32.50 + 2 x 8
      expect(orders[1].association.pickupLocation).toBe('Local du BDE');
      // the products once, then the order and its payment, for each order
      expect(manager.save).toHaveBeenCalledTimes(5);
    });

    it('locks the product rows until the end of the transaction (SELECT ... FOR UPDATE)', async () => {
      await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [{ productId: 3, quantity: 1 }],
      });

      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
    });

    it('merges the same product sent twice into one line', async () => {
      const [order] = await service.checkout(2, {
        paymentToken: 'tok_visa',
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
      const [order] = await service.checkout(2, {
        paymentToken: 'tok_visa',
        items: [
          { productId: 7, quantity: 1 },
          { productId: 8, quantity: 1 },
        ],
      });

      expect(order.totalAmount).toBe(0.3);
    });

    it('rejects the order with 409 when the stock is too low, and saves nothing', async () => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 1, quantity: 26 }],
        }),
      ).rejects.toThrow(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('rejects the WHOLE order if only one of its products lacks stock', async () => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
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
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 999, quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('rejects a deactivated product with 404 (UC4, flow 4b)', async () => {
      await expect(
        service.checkout(2, {
          paymentToken: 'tok_visa',
          items: [{ productId: 9, quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('pays every order with one charge and keeps its share (BR15)', async () => {
      const orders = await service.checkout(2, {
        paymentToken: 'tok_mastercard',
        items: [
          { productId: 10, quantity: 1 },
          { productId: 3, quantity: 2 },
        ],
      });

      const payments = orders.map((order) => order.payment);
      expect(payments.map((p) => p?.status)).toEqual(['PAID', 'PAID']);
      expect(payments.map((p) => p?.brand)).toEqual([
        'mastercard',
        'mastercard',
      ]);
      expect(payments[0]?.reference).toMatch(/^pay_/);
      expect(payments[1]?.reference).toBe(payments[0]?.reference);
      expect(manager.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ amount: 16, orderId: 42 }),
      );
    });

    it('refuses a declined card with 402 and saves nothing (BR15)', async () => {
      const checkout = service.checkout(2, {
        paymentToken: 'tok_declined',
        items: [{ productId: 3, quantity: 1 }],
      });

      await expect(checkout).rejects.toMatchObject({
        status: HttpStatus.PAYMENT_REQUIRED,
      });
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('findForUser (US12)', () => {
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

  describe('findForStaff', () => {
    it('gives every order to an admin and only their association to a manager', async () => {
      ordersRepository.find.mockResolvedValue([]);

      await service.findForStaff({
        id: 1,
        role: UserRole.ADMIN,
        associationId: null,
      });
      await service.findForStaff({
        id: 2,
        role: UserRole.MANAGER,
        associationId: 3,
      });

      expect(ordersRepository.find.mock.calls[0][0].where).toEqual({});
      expect(ordersRepository.find.mock.calls[1][0].where).toEqual({
        associationId: 3,
      });
    });
  });

  describe('findForInvoice (#89)', () => {
    const stored = {
      id: 42,
      userId: 5,
      associationId: 1,
      status: OrderStatus.CONFIRMED,
      totalAmount: 8,
      createdAt: new Date('2026-12-18'),
      readyAt: null,
      pickedUpAt: null,
      cancelledAt: null,
      association: bde,
      items: [],
      payments: [],
      user: {
        id: 5,
        email: 'alice@example.com',
        firstName: 'Alice',
        lastName: 'Martin',
      },
    } as unknown as Order;

    beforeEach(() => ordersRepository.findOne.mockResolvedValue(stored));

    it('gives the customer their own order, with its customer', async () => {
      const order = await service.findForInvoice(42, {
        id: 5,
        role: UserRole.CUSTOMER,
        associationId: null,
      });

      expect(order.customer.email).toBe('alice@example.com');
      expect(order.payment).toBeNull();
    });

    it("answers 404 for another customer's order or an unknown one", async () => {
      await expect(
        service.findForInvoice(42, {
          id: 6,
          role: UserRole.CUSTOMER,
          associationId: null,
        }),
      ).rejects.toThrow(NotFoundException);

      ordersRepository.findOne.mockResolvedValue(null);
      await expect(
        service.findForInvoice(99, {
          id: 1,
          role: UserRole.ADMIN,
          associationId: null,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lets a manager read only the orders of their association', async () => {
      await expect(
        service.findForInvoice(42, {
          id: 2,
          role: UserRole.MANAGER,
          associationId: 1,
        }),
      ).resolves.toMatchObject({ id: 42 });

      await expect(
        service.findForInvoice(42, {
          id: 3,
          role: UserRole.MANAGER,
          associationId: 2,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('notifyReady (#112)', () => {
    const readyOrder = {
      id: 42,
      status: OrderStatus.READY,
      totalAmount: 8,
      pickupCode: 'K7M2QX',
      association: bde,
      items: [],
      payments: [],
      user: {
        id: 2,
        email: 'alice@example.com',
        firstName: 'Alice',
        lastName: 'Martin',
        deletedAt: null,
      },
    } as unknown as Order;

    it('emails the customer, with the pickup code', async () => {
      ordersRepository.findOne.mockResolvedValue(readyOrder);

      await expect(service.notifyReady(42)).resolves.toBe(true);
      expect(mail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alice@example.com',
          text: expect.stringContaining('K7M 2QX') as string,
        }),
      );
    });

    it('sends nothing for a deleted account (BR17)', async () => {
      ordersRepository.findOne.mockResolvedValue(
        Object.assign(Object.create(readyOrder) as Order, {
          user: Object.assign(Object.create(readyOrder.user) as object, {
            deletedAt: new Date(),
          }),
        }),
      );

      await expect(service.notifyReady(42)).resolves.toBe(false);
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('never throws, even if the order cannot be read', async () => {
      ordersRepository.findOne.mockRejectedValue(new Error('db down'));

      await expect(service.notifyReady(42)).resolves.toBe(false);
    });
  });
});
