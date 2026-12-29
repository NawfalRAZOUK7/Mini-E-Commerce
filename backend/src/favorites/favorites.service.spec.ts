import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Product } from '../products/product.entity';
import type { ProductsService } from '../products/products.service';
import type { Favorite } from './favorite.entity';
import { FavoritesService } from './favorites.service';

/** #88, with the repository and the products service faked. */
describe('FavoritesService', () => {
  let execute: jest.Mock;
  let builder: Record<'insert' | 'values' | 'orIgnore', jest.Mock>;
  let repository: Record<'find' | 'delete' | 'createQueryBuilder', jest.Mock>;
  let products: { findActiveById: jest.Mock };
  let service: FavoritesService;

  beforeEach(() => {
    execute = jest.fn().mockResolvedValue(undefined);
    builder = {
      insert: jest.fn(() => builder),
      values: jest.fn(() => builder),
      orIgnore: jest.fn(() => ({ execute })),
    };
    repository = {
      find: jest.fn(),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(() => builder),
    };
    products = { findActiveById: jest.fn().mockResolvedValue({ id: 3 }) };
    service = new FavoritesService(
      repository as unknown as Repository<Favorite>,
      products as unknown as ProductsService,
    );
  });

  it('lists the products on sale, the last added first', async () => {
    const mug = { id: 3, name: 'Mug UPPA' } as Product;
    repository.find.mockResolvedValue([{ productId: 3, product: mug }]);

    await expect(service.list(7)).resolves.toEqual([mug]);
    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 7,
          product: { isActive: true, association: { isActive: true } },
        },
        order: { createdAt: 'DESC', productId: 'DESC' },
      }),
    );
  });

  it('adds a product on sale once (a second time is ignored)', async () => {
    await service.add(7, 3);

    expect(products.findActiveById).toHaveBeenCalledWith(3);
    expect(builder.values).toHaveBeenCalledWith({ userId: 7, productId: 3 });
    expect(builder.orIgnore).toHaveBeenCalled();
    expect(execute).toHaveBeenCalled();
  });

  it('refuses a product that is not on sale (404)', async () => {
    products.findActiveById.mockRejectedValue(new NotFoundException());

    await expect(service.add(7, 99)).rejects.toBeInstanceOf(NotFoundException);
    expect(execute).not.toHaveBeenCalled();
  });

  it('removes a favorite of this customer only', async () => {
    await service.remove(7, 3);
    expect(repository.delete).toHaveBeenCalledWith({ userId: 7, productId: 3 });
  });
});
