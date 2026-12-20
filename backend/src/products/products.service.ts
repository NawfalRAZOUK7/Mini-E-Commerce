import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssociationsService } from '../associations/associations.service';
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

  /** Admin: any product, active or not. */
  async findById(id: number): Promise<Product> {
    const product = await this.products.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return product;
  }

  /** US5: a new product is active straight away. */
  async create(dto: CreateProductDto): Promise<Product> {
    await this.assertAssociation(dto.associationId);
    // Fields are copied one by one: spreading a DTO class instance is flagged by the linter
    const product = this.products.create({
      name: dto.name,
      description: dto.description ?? null,
      price: dto.price,
      stock: dto.stock,
      imageUrl: dto.imageUrl ?? null,
      associationId: dto.associationId,
      isActive: true,
    });
    return this.products.save(product);
  }

  /** Only the fields sent by the client change. */
  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    const product = await this.findById(id);
    if (dto.associationId !== undefined) {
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
  async deactivate(id: number): Promise<void> {
    const product = await this.findById(id);
    if (!product.isActive) {
      return;
    }
    product.isActive = false;
    await this.products.save(product);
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
