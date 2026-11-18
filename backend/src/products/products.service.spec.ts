import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Product } from './product.entity';
import { ProductsService } from './products.service';

/**
 * Unit tests: the TypeORM repository is replaced by a fake (no database).
 * They check the business rules of the service, not SQL.
 */

type FakeRepository = Record<
  'find' | 'findOneBy' | 'create' | 'save' | 'merge',
  jest.Mock
>;

function aProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 1,
    name: 'Mug UPPA',
    description: null,
    price: 8,
    stock: 60,
    imageUrl: null,
    isActive: true,
    createdAt: new Date('2026-11-01'),
    updatedAt: new Date('2026-11-01'),
    ...overrides,
  } as Product;
}

describe('ProductsService', () => {
  let repository: FakeRepository;
  let service: ProductsService;

  beforeEach(() => {
    repository = {
      find: jest.fn(),
      findOneBy: jest.fn(),
      // Same behaviour as TypeORM for these three: no database involved
      create: jest.fn((data: Partial<Product>) => ({ ...data }) as Product),
      save: jest.fn((product: Product) => Promise.resolve(product)),
      merge: jest.fn((target: Product, ...sources: Partial<Product>[]) =>
        Object.assign(target, ...sources),
      ),
    };
    service = new ProductsService(repository as unknown as Repository<Product>);
  });

  describe('findActive (US1)', () => {
    it('only asks for active products, sorted by name (BR6)', async () => {
      repository.find.mockResolvedValue([aProduct()]);

      const products = await service.findActive();

      expect(products).toHaveLength(1);
      expect(repository.find).toHaveBeenCalledWith({
        where: { isActive: true },
        order: { name: 'ASC' },
      });
    });
  });

  describe('findActiveById (US2)', () => {
    it('returns an active product', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ id: 3 }));

      await expect(service.findActiveById(3)).resolves.toMatchObject({ id: 3 });
      expect(repository.findOneBy).toHaveBeenCalledWith({
        id: 3,
        isActive: true,
      });
    });

    it('throws 404 for an unknown or inactive product', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.findActiveById(99)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create (US5)', () => {
    it('creates an active product, with null optional fields when omitted', async () => {
      const created = await service.create({
        name: 'Tote bag',
        price: 10,
        stock: 50,
      });

      expect(created).toMatchObject({
        name: 'Tote bag',
        price: 10,
        stock: 50,
        description: null,
        imageUrl: null,
        isActive: true,
      });
      expect(repository.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('update', () => {
    it('only changes the fields that were sent', async () => {
      repository.findOneBy.mockResolvedValue(
        aProduct({ name: 'Mug UPPA', price: 8 }),
      );

      const updated = await service.update(1, { price: 9.5 });

      expect(updated.price).toBe(9.5);
      expect(updated.name).toBe('Mug UPPA');
      expect(repository.save).toHaveBeenCalledTimes(1);
    });

    it('can reactivate a deactivated product', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ isActive: false }));

      const updated = await service.update(1, { isActive: true });

      expect(updated.isActive).toBe(true);
    });

    it('throws 404 and saves nothing for an unknown product', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.update(99, { price: 1 })).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe('deactivate (BR6: soft delete)', () => {
    it('sets isActive to false instead of deleting the row', async () => {
      const product = aProduct({ isActive: true });
      repository.findOneBy.mockResolvedValue(product);

      await service.deactivate(1);

      expect(product.isActive).toBe(false);
      expect(repository.save).toHaveBeenCalledWith(product);
    });

    it('is idempotent: an inactive product is not saved again', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ isActive: false }));

      await service.deactivate(1);

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('throws 404 for an unknown product', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.deactivate(99)).rejects.toThrow(NotFoundException);
    });
  });
});
