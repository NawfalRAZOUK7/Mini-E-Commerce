import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Like, MoreThan, type Repository } from 'typeorm';
import type { AssociationsService } from '../associations/associations.service';
import type { CategoriesService } from '../categories/categories.service';
import { UserRole } from '../users/user.entity';
import type { Actor } from '../users/users.service';
import type { ProductVariant } from './product-variant.entity';
import { type Product, ProductType } from './product.entity';
import {
  activeStock,
  applyEventRules,
  escapeLike,
  isPastEvent,
  ProductsService,
} from './products.service';

/**
 * Unit tests: the TypeORM repository is replaced by a fake (no database).
 * They check the business rules of the service, not SQL.
 */

type FakeRepository = Record<
  | 'find'
  | 'findAndCount'
  | 'findOne'
  | 'findOneBy'
  | 'create'
  | 'save'
  | 'merge'
  | 'update',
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
    associationId: 1,
    isActive: true,
    createdAt: new Date('2026-11-01'),
    updatedAt: new Date('2026-11-01'),
    ...overrides,
  } as Product;
}

const admin: Actor = { id: 1, role: UserRole.ADMIN, associationId: null };
/** Manager of association 1 (the association of aProduct()). */
const manager: Actor = { id: 2, role: UserRole.MANAGER, associationId: 1 };

describe('ProductsService', () => {
  let repository: FakeRepository;
  let associations: { existsActive: jest.Mock };
  let categories: { exists: jest.Mock };
  let variantRepository: Record<
    'find' | 'findBy' | 'create' | 'merge' | 'save',
    jest.Mock
  >;
  let service: ProductsService;

  beforeEach(() => {
    repository = {
      find: jest.fn(),
      findAndCount: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      // Same behaviour as TypeORM for these three: no database involved
      create: jest.fn((data: Partial<Product>) => ({ ...data }) as Product),
      save: jest.fn((product: Product) => Promise.resolve(product)),
      merge: jest.fn((target: Product, ...sources: Partial<Product>[]) =>
        Object.assign(target, ...sources),
      ),
      update: jest.fn().mockResolvedValue(undefined),
    };
    associations = { existsActive: jest.fn().mockResolvedValue(true) };
    categories = { exists: jest.fn().mockResolvedValue(true) };
    variantRepository = {
      find: jest.fn().mockResolvedValue([]),
      findBy: jest.fn().mockResolvedValue([]),
      create: jest.fn((data: Partial<ProductVariant>) => ({
        isActive: true,
        ...data,
      })),
      merge: jest.fn((target: object, ...sources: object[]) =>
        Object.assign(target, ...sources),
      ),
      save: jest.fn((variant: ProductVariant) => Promise.resolve(variant)),
    };
    service = new ProductsService(
      repository as unknown as Repository<Product>,
      variantRepository as unknown as Repository<ProductVariant>,
      associations as unknown as AssociationsService,
      categories as unknown as CategoriesService,
    );
  });

  describe('findCatalog (US1, #86)', () => {
    const active = { isActive: true, association: { isActive: true } };
    /** #123: the items, and the tickets of events still to come. */
    const upcoming = (where: object) => [
      { ...where, type: ProductType.ITEM },
      {
        ...where,
        type: ProductType.TICKET,
        eventStartsAt: MoreThan(expect.any(Date)),
      },
    ];

    beforeEach(() => {
      repository.findAndCount.mockResolvedValue([[aProduct()], 1]);
    });

    it('lists active products of active associations, by name, 100 at most (BR6)', async () => {
      await expect(service.findCatalog()).resolves.toEqual([[aProduct()], 1]);
      expect(repository.findAndCount).toHaveBeenCalledWith({
        where: upcoming(active),
        relations: { association: true, category: true, variants: true },
        order: { name: 'ASC', id: 'ASC' },
        skip: 0,
        take: 100,
      });
    });

    it('can keep the products of one association', async () => {
      await service.findCatalog({ association: 'bds-anglet' });

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: upcoming({
            isActive: true,
            association: { isActive: true, slug: 'bds-anglet' },
          }),
        }),
      );
    });

    it('can keep the products of one category (#122)', async () => {
      await service.findCatalog({ category: 'vetements' });

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: upcoming({ ...active, category: { slug: 'vetements' } }),
        }),
      );
    });

    it('looks for the words in the name OR the description', async () => {
      await service.findCatalog({ q: 'mug' });

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: upcoming(active).flatMap((where) => [
            { ...where, name: Like('%mug%') },
            { ...where, description: Like('%mug%') },
          ]),
        }),
      );
    });

    it('skips the previous pages', async () => {
      await service.findCatalog({ page: 3, limit: 12 });

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 24, take: 12 }),
      );
    });

    it.each([
      ['price_asc', { price: 'ASC', name: 'ASC', id: 'ASC' }],
      ['price_desc', { price: 'DESC', name: 'ASC', id: 'ASC' }],
      ['newest', { createdAt: 'DESC', id: 'DESC' }],
    ] as const)('sorts by %s', async (sort, order) => {
      await service.findCatalog({ sort });

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ order }),
      );
    });
  });

  describe('variants (#118, BR16)', () => {
    function aVariant(overrides: Partial<ProductVariant>): ProductVariant {
      return {
        id: 11,
        productId: 1,
        label: 'M',
        priceDelta: 0,
        stock: 5,
        isActive: true,
        ...overrides,
      } as ProductVariant;
    }

    beforeEach(() => {
      repository.findOneBy.mockResolvedValue(aProduct({ stock: 60 }));
    });

    it('adds a size and puts the product stock to the sum of the sizes', async () => {
      variantRepository.find
        .mockResolvedValueOnce([aVariant({})]) // before
        .mockResolvedValueOnce([
          aVariant({}),
          aVariant({ id: 12, label: 'L', stock: 3 }),
        ]); // after

      await service.addVariant(1, { label: 'L', stock: 3 }, manager);

      expect(variantRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ productId: 1, label: 'L', priceDelta: 0 }),
      );
      expect(repository.update).toHaveBeenCalledWith({ id: 1 }, { stock: 8 });
    });

    it('refuses the same label twice, whatever the case (409)', async () => {
      variantRepository.find.mockResolvedValue([aVariant({ label: 'XL' })]);

      await expect(
        service.addVariant(1, { label: 'xl', stock: 1 }, admin),
      ).rejects.toThrow(ConflictException);
      expect(variantRepository.save).not.toHaveBeenCalled();
    });

    it('refuses a variant that would cost less than 0 (400)', async () => {
      await expect(
        service.addVariant(1, { label: 'S', stock: 1, priceDelta: -9 }, admin),
      ).rejects.toThrow(BadRequestException);
    });

    it('refuses a manager of another association (403)', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ associationId: 2 }));

      await expect(
        service.addVariant(1, { label: 'S', stock: 1 }, manager),
      ).rejects.toThrow(ForbiddenException);
    });

    it('updates a variant; a removed size no longer counts in the stock', async () => {
      const m = aVariant({});
      const l = aVariant({ id: 12, label: 'L', stock: 3 });
      variantRepository.find.mockResolvedValue([m, l]);

      await service.updateVariant(1, 12, { isActive: false }, admin);

      expect(l.isActive).toBe(false);
      expect(repository.update).toHaveBeenCalledWith({ id: 1 }, { stock: 5 });
    });

    it('answers 404 for a variant of another product', async () => {
      await expect(
        service.updateVariant(1, 99, { stock: 1 }, admin),
      ).rejects.toThrow(NotFoundException);
    });

    it('keeps the stock of the sizes when the product is updated', async () => {
      variantRepository.findBy.mockResolvedValue([aVariant({ stock: 4 })]);

      const product = await service.update(1, { stock: 99 }, admin);

      expect(product.stock).toBe(4);
    });

    it('sums only the active variants, or gives null without any', () => {
      expect(
        activeStock([aVariant({}), aVariant({ stock: 7, isActive: false })]),
      ).toBe(5);
      expect(activeStock([])).toBeNull();
    });
  });

  describe('escapeLike', () => {
    it('keeps %, _ and \\ as plain characters', () => {
      expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
      expect(escapeLike('sweat')).toBe('sweat');
    });
  });

  describe('findActiveById (US3)', () => {
    it('returns an active product', async () => {
      repository.findOne.mockResolvedValue(aProduct({ id: 3 }));

      await expect(service.findActiveById(3)).resolves.toMatchObject({ id: 3 });
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: 3, isActive: true, association: { isActive: true } },
        relations: { association: true, category: true, variants: true },
      });
    });

    it('throws 404 for an unknown or inactive product', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.findActiveById(99)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create (US25)', () => {
    it('creates an active product, with null optional fields when omitted', async () => {
      const created = await service.create(
        { name: 'Tote bag', price: 10, stock: 50, associationId: 2 },
        admin,
      );

      expect(created).toMatchObject({
        name: 'Tote bag',
        price: 10,
        stock: 50,
        associationId: 2,
        description: null,
        imageUrl: null,
        categoryId: null,
        isActive: true,
      });
      expect(associations.existsActive).toHaveBeenCalledWith(2);
      expect(categories.exists).not.toHaveBeenCalled();
      expect(repository.save).toHaveBeenCalledTimes(1);
    });

    it('refuses an unknown or inactive association (400)', async () => {
      associations.existsActive.mockResolvedValue(false);

      await expect(
        service.create(
          { name: 'Tote bag', price: 10, stock: 50, associationId: 9 },
          admin,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe('category (#122)', () => {
    it('creates a product in an existing category', async () => {
      const created = await service.create(
        {
          name: 'Bonnet',
          price: 12,
          stock: 5,
          associationId: 1,
          categoryId: 3,
        },
        admin,
      );

      expect(categories.exists).toHaveBeenCalledWith(3);
      expect(created.categoryId).toBe(3);
    });

    it('refuses an unknown category (400) and saves nothing', async () => {
      categories.exists.mockResolvedValue(false);

      await expect(
        service.create(
          {
            name: 'Bonnet',
            price: 12,
            stock: 5,
            associationId: 1,
            categoryId: 99,
          },
          admin,
        ),
      ).rejects.toThrow('Category 99 does not exist');
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('moves a product to another category, or removes it with null', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ categoryId: 1 }));
      const moved = await service.update(1, { categoryId: 2 }, admin);
      expect(moved.categoryId).toBe(2);
      expect(categories.exists).toHaveBeenCalledWith(2);

      categories.exists.mockClear();
      repository.findOneBy.mockResolvedValue(aProduct({ categoryId: 2 }));
      const removed = await service.update(1, { categoryId: null }, admin);
      expect(removed.categoryId).toBeNull();
      expect(categories.exists).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('only changes the fields that were sent', async () => {
      repository.findOneBy.mockResolvedValue(
        aProduct({ name: 'Mug UPPA', price: 8 }),
      );

      const updated = await service.update(1, { price: 9.5 }, admin);

      expect(updated.price).toBe(9.5);
      expect(updated.name).toBe('Mug UPPA');
      expect(repository.save).toHaveBeenCalledTimes(1);
    });

    it('checks the new association before moving a product', async () => {
      repository.findOneBy.mockResolvedValue(aProduct());
      associations.existsActive.mockResolvedValue(false);

      await expect(
        service.update(1, { associationId: 9 }, admin),
      ).rejects.toThrow(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('can reactivate a deactivated product', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ isActive: false }));

      const updated = await service.update(1, { isActive: true }, admin);

      expect(updated.isActive).toBe(true);
    });

    it('throws 404 and saves nothing for an unknown product', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.update(99, { price: 1 }, admin)).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  describe('deactivate (BR6: soft delete)', () => {
    it('sets isActive to false instead of deleting the row', async () => {
      const product = aProduct({ isActive: true });
      repository.findOneBy.mockResolvedValue(product);

      await service.deactivate(1, admin);

      expect(product.isActive).toBe(false);
      expect(repository.save).toHaveBeenCalledWith(product);
    });

    it('is idempotent: an inactive product is not saved again', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ isActive: false }));

      await service.deactivate(1, admin);

      expect(repository.save).not.toHaveBeenCalled();
    });

    it('throws 404 for an unknown product', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.deactivate(99, admin)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('ownership (BR12)', () => {
    it('lists every product, active or not, for an admin', async () => {
      repository.find.mockResolvedValue([]);

      await service.findManageable(admin);

      expect(repository.find).toHaveBeenCalledWith({
        where: {},
        relations: { association: true, category: true, variants: true },
        order: { name: 'ASC' },
      });
    });

    it('lists only the products of their association for a manager', async () => {
      repository.find.mockResolvedValue([]);

      await service.findManageable(manager);

      expect(repository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { associationId: 1 } }),
      );
    });

    it('requires the association when an admin creates a product', async () => {
      await expect(
        service.create({ name: 'Bonnet', price: 12, stock: 5 }, admin),
      ).rejects.toThrow(BadRequestException);
    });

    it("creates a manager's product in their own association", async () => {
      const created = await service.create(
        { name: 'Bonnet', price: 12, stock: 5 },
        manager,
      );

      expect(created.associationId).toBe(1);
      expect(associations.existsActive).toHaveBeenCalledWith(1);
    });

    it('refuses a manager creating a product for another association', async () => {
      await expect(
        service.create(
          { name: 'Bonnet', price: 12, stock: 5, associationId: 2 },
          manager,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('lets a manager edit and remove the products of their association', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ associationId: 1 }));

      await expect(
        service.update(1, { stock: 3 }, manager),
      ).resolves.toMatchObject({ stock: 3 });
      await service.deactivate(1, manager);
      expect(repository.save).toHaveBeenCalledTimes(2);
    });

    it('refuses a manager touching a product of another association', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ associationId: 2 }));

      await expect(service.update(1, { stock: 3 }, manager)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.deactivate(1, manager)).rejects.toThrow(
        ForbiddenException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('refuses a manager moving a product to another association', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ associationId: 1 }));

      await expect(
        service.update(1, { associationId: 2 }, manager),
      ).rejects.toThrow(ForbiddenException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('lets an admin manage the products of any association', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ associationId: 5 }));

      await expect(
        service.update(1, { associationId: 2 }, admin),
      ).resolves.toMatchObject({ associationId: 2 });
    });

    it('refuses a manager without association', async () => {
      const orphan: Actor = { ...manager, associationId: null };

      await expect(service.findManageable(orphan)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('setImage (#82)', () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2,
    ]);
    let dir: string;

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'uploads-'));
      process.env.UPLOADS_DIR = dir;
    });
    afterEach(() => {
      delete process.env.UPLOADS_DIR;
    });

    it('saves the photo under a random name and points imageUrl at it', async () => {
      repository.findOneBy.mockResolvedValue(aProduct());

      const product = await service.setImage(1, png, manager);

      expect(product.imageUrl).toMatch(/^\/api\/uploads\/[0-9a-f-]{36}\.png$/);
      expect(readdirSync(dir)).toEqual([product.imageUrl!.split('/').pop()]);
    });

    it('removes the previous uploaded photo', async () => {
      writeFileSync(join(dir, 'old.png'), png);
      repository.findOneBy.mockResolvedValue(
        aProduct({ imageUrl: '/api/uploads/old.png' }),
      );

      await service.setImage(1, png, admin);

      expect(existsSync(join(dir, 'old.png'))).toBe(false);
      expect(readdirSync(dir)).toHaveLength(1);
    });

    it('refuses a file that is not a JPEG, PNG or WebP (400), whatever its name', async () => {
      repository.findOneBy.mockResolvedValue(aProduct());

      await expect(
        service.setImage(1, Buffer.from('<svg onload="alert(1)">'), admin),
      ).rejects.toThrow(BadRequestException);
      expect(readdirSync(dir)).toEqual([]);
    });

    it('refuses a manager of another association (403) and writes nothing', async () => {
      repository.findOneBy.mockResolvedValue(aProduct({ associationId: 2 }));

      await expect(service.setImage(1, png, manager)).rejects.toThrow(
        ForbiddenException,
      );
      expect(readdirSync(dir)).toEqual([]);
    });
  });
});

describe('tickets (#123)', () => {
  const ticket = (fields: Partial<Product> = {}) =>
    ({
      type: ProductType.TICKET,
      eventStartsAt: new Date('2027-06-12T18:30:00Z'),
      eventPlace: 'Casino de Biarritz',
      ...fields,
    }) as Product;

  it('needs the date and the place of the event', () => {
    expect(() => applyEventRules(ticket(), [])).not.toThrow();
    expect(() => applyEventRules(ticket({ eventPlace: null }), [])).toThrow(
      'A ticket needs the date and the place of its event',
    );
    expect(() => applyEventRules(ticket({ eventStartsAt: null }), [])).toThrow(
      BadRequestException,
    );
  });

  it('has no sizes or colours', () => {
    const size = { isActive: true } as ProductVariant;
    expect(() => applyEventRules(ticket(), [size])).toThrow(
      'A ticket has no sizes or colours',
    );
    // A size taken off sale is not in the way
    expect(() =>
      applyEventRules(ticket(), [{ isActive: false } as ProductVariant]),
    ).not.toThrow();
  });

  it('forgets the event of an item', () => {
    const item = ticket({ type: ProductType.ITEM });
    applyEventRules(item, []);
    expect(item.eventStartsAt).toBeNull();
    expect(item.eventPlace).toBeNull();
  });

  it('is past once its event has started, never for an item', () => {
    const now = new Date('2027-06-12T18:30:00Z');
    expect(isPastEvent(ticket(), now)).toBe(true);
    expect(isPastEvent(ticket(), new Date('2027-06-12T18:29:59Z'))).toBe(false);
    expect(isPastEvent(ticket({ type: ProductType.ITEM }), now)).toBe(false);
  });
});
