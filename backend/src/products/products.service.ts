import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  FindOptionsOrder,
  FindOptionsWhere,
  Like,
  MoreThan,
  Repository,
} from 'typeorm';
import { AssociationsService } from '../associations/associations.service';
import { CategoriesService } from '../categories/categories.service';
import { UserRole } from '../users/user.entity';
import type { Actor } from '../users/users.service';
import {
  CatalogQueryDto,
  CatalogSort,
  MAX_PAGE_SIZE,
} from './dto/catalog-query.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { detectImageType, uploadsDir, UPLOADS_URL } from './product-image';
import { ProductVariant } from './product-variant.entity';
import { Product, ProductType } from './product.entity';

/** Each sort ends on a unique column, so pages never overlap. */
const SORTS: Record<CatalogSort, FindOptionsOrder<Product>> = {
  name: { name: 'ASC', id: 'ASC' },
  price_asc: { price: 'ASC', name: 'ASC', id: 'ASC' },
  price_desc: { price: 'DESC', name: 'ASC', id: 'ASC' },
  newest: { createdAt: 'DESC', id: 'DESC' },
};

/** Sum of the stock of the active variants, or null when there are none (BR16). */
export function activeStock(variants: ProductVariant[]): number | null {
  const active = variants.filter((v) => v.isActive);
  return active.length === 0
    ? null
    : active.reduce((sum, v) => sum + v.stock, 0);
}

/** Two variants of a product cannot have the same label (any case): 409. */
function assertUniqueLabel(variants: ProductVariant[], label: string): void {
  const wanted = label.toLocaleLowerCase('fr');
  if (variants.some((v) => v.label.toLocaleLowerCase('fr') === wanted)) {
    throw new ConflictException(`The variant "${label}" already exists`);
  }
}

/** A variant never costs less than 0 (BR8): 400. */
function assertPrices(price: number, variants: ProductVariant[]): void {
  if (variants.some((v) => Math.round((price + v.priceDelta) * 100) < 0)) {
    throw new BadRequestException(
      'A variant cannot cost less than 0 (price + priceDelta)',
    );
  }
}

/** `%` and `_` typed by the customer are plain characters, not LIKE wildcards. */
/**
 * #123: a ticket needs the date and the place of its event, and has no sizes
 * (its stock is its seats); an item has no event. Changes the product in place.
 */
export function applyEventRules(
  product: Product,
  variants: ProductVariant[],
): void {
  if (product.type !== ProductType.TICKET) {
    product.eventStartsAt = null;
    product.eventPlace = null;
    return;
  }
  if (!product.eventStartsAt || !product.eventPlace) {
    throw new BadRequestException(
      'A ticket needs the date and the place of its event',
    );
  }
  if (variants.some((v) => v.isActive)) {
    throw new BadRequestException(
      'A ticket has no sizes or colours: remove them first',
    );
  }
}

/** #123: a ticket can no longer be bought once its event has started. */
export function isPastEvent(product: Product, now = new Date()): boolean {
  return (
    product.type === ProductType.TICKET &&
    product.eventStartsAt !== null &&
    product.eventStartsAt.getTime() <= now.getTime()
  );
}

export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variants: Repository<ProductVariant>,
    private readonly associations: AssociationsService,
    private readonly categories: CategoriesService,
  ) {}

  /**
   * US1 + #86: one page of the catalog. Only active products of active
   * associations (BR6), optionally of one association and of one category
   * (#122), whose name or description contains `q`. Returns the page and
   * the total count.
   */
  findCatalog(query: CatalogQueryDto = {}): Promise<[Product[], number]> {
    const base: FindOptionsWhere<Product> = {
      isActive: true,
      association: {
        isActive: true,
        ...(query.association ? { slug: query.association } : {}),
      },
      ...(query.category ? { category: { slug: query.category } } : {}),
    };
    // #123: the items, and the tickets of events still to come
    const bases: FindOptionsWhere<Product>[] = [
      { ...base, type: ProductType.ITEM },
      {
        ...base,
        type: ProductType.TICKET,
        eventStartsAt: MoreThan(new Date()),
      },
    ];
    const pattern = query.q ? Like(`%${escapeLike(query.q)}%`) : undefined;
    const limit = query.limit ?? MAX_PAGE_SIZE;
    return this.products.findAndCount({
      // Conditions in an array are joined with OR
      where: pattern
        ? bases.flatMap((b) => [
            { ...b, name: pattern },
            { ...b, description: pattern },
          ])
        : bases,
      relations: { association: true, category: true, variants: true },
      order: SORTS[query.sort ?? 'name'],
      skip: ((query.page ?? 1) - 1) * limit,
      take: limit,
    });
  }

  /** US3: an unknown or deactivated product is "not found" for the public. */
  async findActiveById(id: number): Promise<Product> {
    const product = await this.products.findOne({
      where: { id, isActive: true, association: { isActive: true } },
      relations: { association: true, category: true, variants: true },
    });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return product;
  }

  /**
   * Back office: every product the actor may manage, active or not (BR12).
   * An admin sees all of them, a manager only those of their association.
   */
  async findManageable(actor: Actor): Promise<Product[]> {
    return this.products.find({
      where:
        actor.role === UserRole.ADMIN
          ? {}
          : { associationId: this.ownAssociation(actor) },
      relations: { association: true, category: true, variants: true },
      order: { name: 'ASC' },
    });
  }

  /** Any product, active or not. */
  async findById(id: number): Promise<Product> {
    const product = await this.products.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return product;
  }

  /** US19, US25: a new product is active straight away. */
  async create(dto: CreateProductDto, actor: Actor): Promise<Product> {
    const associationId = this.targetAssociation(dto.associationId, actor);
    await this.assertAssociation(associationId);
    await this.assertCategory(dto.categoryId);
    // Fields are copied one by one: spreading a DTO class instance is flagged by the linter
    const product = this.products.create({
      name: dto.name,
      description: dto.description ?? null,
      price: dto.price,
      stock: dto.stock,
      imageUrl: dto.imageUrl ?? null,
      associationId,
      categoryId: dto.categoryId ?? null,
      type: dto.type ?? ProductType.ITEM,
      eventStartsAt: dto.eventStartsAt ?? null,
      eventPlace: dto.eventPlace ?? null,
      isActive: true,
    });
    applyEventRules(product, []);
    return this.products.save(product);
  }

  /** Only the fields sent by the client change. */
  async update(
    id: number,
    dto: UpdateProductDto,
    actor: Actor,
  ): Promise<Product> {
    const product = await this.findById(id);
    this.assertCanManage(product, actor);
    if (dto.associationId !== undefined) {
      // A manager cannot give a product to another association
      this.targetAssociation(dto.associationId, actor);
      await this.assertAssociation(dto.associationId);
    }
    await this.assertCategory(dto.categoryId);
    const variants = await this.variants.findBy({ productId: id });
    this.products.merge(product, dto);
    applyEventRules(product, variants);
    assertPrices(product.price, variants);
    // BR16: with active variants, the stock is theirs (a stock sent here is ignored)
    const sum = activeStock(variants);
    if (sum !== null) product.stock = sum;
    return this.products.save(product);
  }

  /** #118: adds a size or colour to a product the actor manages. */
  async addVariant(
    productId: number,
    dto: CreateVariantDto,
    actor: Actor,
  ): Promise<ProductVariant[]> {
    const product = await this.findById(productId);
    this.assertCanManage(product, actor);
    if (product.type === ProductType.TICKET) {
      throw new BadRequestException('A ticket has no sizes or colours');
    }
    const variants = await this.variantsOf(productId);
    assertUniqueLabel(variants, dto.label);
    const variant = this.variants.create({
      productId,
      label: dto.label,
      stock: dto.stock,
      priceDelta: dto.priceDelta ?? 0,
    });
    assertPrices(product.price, [...variants, variant]);
    await this.variants.save(variant);
    return this.syncStock(product);
  }

  /** #118: changes a variant (label, stock, price difference, on sale or not). */
  async updateVariant(
    productId: number,
    variantId: number,
    dto: UpdateVariantDto,
    actor: Actor,
  ): Promise<ProductVariant[]> {
    const product = await this.findById(productId);
    this.assertCanManage(product, actor);
    const variants = await this.variantsOf(productId);
    const variant = variants.find((v) => v.id === variantId);
    if (!variant) {
      throw new NotFoundException(`Variant ${variantId} not found`);
    }
    if (dto.label !== undefined) {
      assertUniqueLabel(
        variants.filter((v) => v.id !== variantId),
        dto.label,
      );
    }
    this.variants.merge(variant, dto);
    assertPrices(product.price, variants);
    await this.variants.save(variant);
    return this.syncStock(product);
  }

  private variantsOf(productId: number): Promise<ProductVariant[]> {
    return this.variants.find({ where: { productId }, order: { id: 'ASC' } });
  }

  /** BR16: the product shows the stock of its active variants; returns them all. */
  private async syncStock(product: Product): Promise<ProductVariant[]> {
    const variants = await this.variantsOf(product.id);
    const sum = activeStock(variants);
    if (sum !== null && sum !== product.stock) {
      await this.products.update({ id: product.id }, { stock: sum });
    }
    return variants;
  }

  /**
   * #82: saves the photo of a product under a random name and points imageUrl at it.
   * Only JPEG, PNG and WebP, checked from the bytes themselves; the previous uploaded
   * photo of the product is removed.
   */
  async setImage(id: number, bytes: Buffer, actor: Actor): Promise<Product> {
    const product = await this.findById(id);
    this.assertCanManage(product, actor);
    const type = detectImageType(bytes);
    if (!type) {
      throw new BadRequestException(
        'The image must be a JPEG, PNG or WebP file',
      );
    }

    const dir = uploadsDir();
    await mkdir(dir, { recursive: true });
    const name = `${randomUUID()}.${type}`;
    await writeFile(join(dir, name), bytes);

    const previous = product.imageUrl;
    product.imageUrl = `${UPLOADS_URL}${name}`;
    const saved = await this.products.save(product);

    if (previous?.startsWith(UPLOADS_URL)) {
      // basename(): never follow a path out of the uploads folder
      await unlink(join(dir, basename(previous))).catch(() => undefined);
    }
    return saved;
  }

  /**
   * BR6: "deleting" a product deactivates it, so past orders keep their items.
   * It disappears from the catalog; PATCH { isActive: true } brings it back.
   * Idempotent: deleting an already inactive product changes nothing.
   */
  async deactivate(id: number, actor: Actor): Promise<void> {
    const product = await this.findById(id);
    this.assertCanManage(product, actor);
    if (!product.isActive) {
      return;
    }
    product.isActive = false;
    await this.products.save(product);
  }

  /** BR12: a manager only manages the products of their own association. */
  private assertCanManage(product: Product, actor: Actor): void {
    if (
      actor.role !== UserRole.ADMIN &&
      product.associationId !== this.ownAssociation(actor)
    ) {
      throw new ForbiddenException(
        'This product belongs to another association',
      );
    }
  }

  /**
   * The association a product is created in (or moved to):
   * the one chosen by an admin, always their own for a manager.
   */
  private targetAssociation(
    requested: number | undefined,
    actor: Actor,
  ): number {
    if (actor.role === UserRole.ADMIN) {
      if (requested === undefined) {
        throw new BadRequestException('associationId is required');
      }
      return requested;
    }
    const own = this.ownAssociation(actor);
    if (requested !== undefined && requested !== own) {
      throw new ForbiddenException(
        'A manager can only sell products for their own association',
      );
    }
    return own;
  }

  /** A manager without association cannot exist (DB check, BR11); refuse anyway. */
  private ownAssociation(actor: Actor): number {
    if (actor.associationId === null) {
      throw new ForbiddenException('You do not manage any association');
    }
    return actor.associationId;
  }

  /** #122: a category sent by the client must exist (null or none: no category). */
  private async assertCategory(categoryId: number | null | undefined) {
    if (categoryId === null || categoryId === undefined) return;
    if (!(await this.categories.exists(categoryId))) {
      throw new BadRequestException(`Category ${categoryId} does not exist`);
    }
  }

  /** A product can only be sold by an existing, active association. */
  private async assertAssociation(associationId: number): Promise<void> {
    if (!(await this.associations.existsActive(associationId))) {
      throw new BadRequestException(
        `Association ${associationId} does not exist or is inactive`,
      );
    }
  }
}
