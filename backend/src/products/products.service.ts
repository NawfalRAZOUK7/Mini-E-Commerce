import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssociationsService } from '../associations/associations.service';
import { UserRole } from '../users/user.entity';
import type { Actor } from '../users/users.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly associations: AssociationsService,
  ) {}

  /**
   * US1: the catalog only lists active products of active associations (BR6),
   * sorted by name, optionally for one association (its slug).
   */
  findActive(associationSlug?: string): Promise<Product[]> {
    return this.products.find({
      where: {
        isActive: true,
        association: {
          isActive: true,
          ...(associationSlug ? { slug: associationSlug } : {}),
        },
      },
      relations: { association: true },
      order: { name: 'ASC' },
    });
  }

  /** US2: an unknown or deactivated product is "not found" for the public. */
  async findActiveById(id: number): Promise<Product> {
    const product = await this.products.findOne({
      where: { id, isActive: true, association: { isActive: true } },
      relations: { association: true },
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
      relations: { association: true },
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

  /** US5: a new product is active straight away. */
  async create(dto: CreateProductDto, actor: Actor): Promise<Product> {
    const associationId = this.targetAssociation(dto.associationId, actor);
    await this.assertAssociation(associationId);
    // Fields are copied one by one: spreading a DTO class instance is flagged by the linter
    const product = this.products.create({
      name: dto.name,
      description: dto.description ?? null,
      price: dto.price,
      stock: dto.stock,
      imageUrl: dto.imageUrl ?? null,
      associationId,
      isActive: true,
    });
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
    this.products.merge(product, dto);
    return this.products.save(product);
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

  /** A product can only be sold by an existing, active association. */
  private async assertAssociation(associationId: number): Promise<void> {
    if (!(await this.associations.existsActive(associationId))) {
      throw new BadRequestException(
        `Association ${associationId} does not exist or is inactive`,
      );
    }
  }
}
