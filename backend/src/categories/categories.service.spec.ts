import type { Repository } from 'typeorm';
import { CategoriesService } from './categories.service';
import type { Category } from './category.entity';

/** #122: categories of products, with their number of products on sale. */
describe('CategoriesService', () => {
  let repository: Record<'find' | 'existsBy' | 'createQueryBuilder', jest.Mock>;
  let service: CategoriesService;

  beforeEach(() => {
    repository = {
      find: jest.fn().mockResolvedValue([]),
      existsBy: jest.fn().mockResolvedValue(true),
      createQueryBuilder: jest.fn(),
    };
    service = new CategoriesService(
      repository as unknown as Repository<Category>,
    );
  });

  it('lists every category in the order of the catalog filters', async () => {
    await service.findAll();

    expect(repository.find).toHaveBeenCalledWith({
      order: { position: 'ASC', name: 'ASC' },
    });
  });

  it('counts the active products of active associations, as numbers', async () => {
    const query = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      // MySQL returns the ids and the COUNT as strings
      getRawMany: jest.fn().mockResolvedValue([
        { id: '1', count: '3' },
        { id: 2, count: 4 },
      ]),
    };
    repository.createQueryBuilder.mockReturnValue(query);

    const counts = await service.countProductsOnSale();

    expect([...counts]).toEqual([
      [1, 3],
      [2, 4],
    ]);
    expect(query.innerJoin).toHaveBeenCalledWith(
      'category.products',
      'product',
      'product.isActive = :active',
      { active: true },
    );
    expect(query.innerJoin).toHaveBeenCalledWith(
      'product.association',
      'association',
      'association.isActive = :active',
      { active: true },
    );
  });

  it('says whether a category exists', async () => {
    repository.existsBy.mockResolvedValue(false);

    await expect(service.exists(42)).resolves.toBe(false);
    expect(repository.existsBy).toHaveBeenCalledWith({ id: 42 });
  });
});
