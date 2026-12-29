import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import type { MailService } from '../mail/mail.service';
import type { Product } from '../products/product.entity';
import type { StockAlert } from './stock-alert.entity';
import { StockAlertsService } from './stock-alerts.service';

/** #125, with the repositories and the mail faked. */
describe('StockAlertsService', () => {
  let alerts: Record<'find' | 'delete' | 'createQueryBuilder', jest.Mock>;
  let products: { findOne: jest.Mock };
  let mail: { send: jest.Mock };
  let execute: jest.Mock;
  let service: StockAlertsService;

  const waiting = (userId: number, productId: number) => ({
    userId,
    productId,
    user: { email: `user${userId}@example.com`, firstName: 'Léa' },
    product: { name: 'Mug UPPA', association: { name: 'BDE Sciences' } },
  });

  beforeEach(() => {
    execute = jest.fn().mockResolvedValue(undefined);
    const builder: Record<'insert' | 'values' | 'orIgnore', jest.Mock> = {
      insert: jest.fn(() => builder),
      values: jest.fn(() => builder),
      orIgnore: jest.fn(() => ({ execute })),
    };
    alerts = {
      find: jest.fn().mockResolvedValue([]),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(() => builder),
    };
    products = { findOne: jest.fn() };
    mail = { send: jest.fn().mockResolvedValue(true) };
    service = new StockAlertsService(
      alerts as unknown as Repository<StockAlert>,
      products as unknown as Repository<Product>,
      mail as unknown as MailService,
      { get: () => 'https://shop.example.com' } as unknown as ConfigService,
    );
  });

  describe('add', () => {
    it('waits for a product out of stock', async () => {
      products.findOne.mockResolvedValue({ id: 3, stock: 0 });
      await service.add(7, 3);
      expect(execute).toHaveBeenCalled();
    });

    it('refuses a product in stock (409) or not on sale (404)', async () => {
      products.findOne.mockResolvedValue({ id: 3, stock: 2 });
      await expect(service.add(7, 3)).rejects.toBeInstanceOf(ConflictException);

      products.findOne.mockResolvedValue(null);
      await expect(service.add(7, 3)).rejects.toBeInstanceOf(NotFoundException);
      expect(execute).not.toHaveBeenCalled();
    });
  });

  describe('notifyBackInStock', () => {
    it('emails each customer waiting once, then forgets the request', async () => {
      alerts.find.mockResolvedValue([waiting(7, 3), waiting(8, 3)]);

      await expect(service.notifyBackInStock([3, 3])).resolves.toBe(2);

      expect(alerts.delete).toHaveBeenCalledWith({ userId: 7, productId: 3 });
      expect(alerts.delete).toHaveBeenCalledWith({ userId: 8, productId: 3 });
      expect(mail.send).toHaveBeenCalledTimes(2);
      expect(mail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user7@example.com',
          subject: 'De retour : Mug UPPA',
          text: expect.stringContaining('https://shop.example.com/products/3'),
        }),
      );
    });

    it('sends nothing when another call already took the request', async () => {
      alerts.find.mockResolvedValue([waiting(7, 3)]);
      alerts.delete.mockResolvedValue({ affected: 0 });

      await service.notifyBackInStock([3]);

      expect(mail.send).not.toHaveBeenCalled();
    });

    it('never throws: the change of stock is already saved', async () => {
      alerts.find.mockRejectedValue(new Error('db down'));
      await expect(service.notifyBackInStock([3])).resolves.toBe(0);
      await expect(service.notifyBackInStock([])).resolves.toBe(0);
    });
  });
});
