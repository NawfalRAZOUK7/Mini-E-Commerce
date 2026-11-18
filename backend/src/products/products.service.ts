import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  /** US1: the catalog only lists active products (BR6), sorted by name. */
  findActive(): Promise<Product[]> {
    return this.products.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
  }

  /** US2: an unknown or deactivated product is "not found" for the public. */
  async findActiveById(id: number): Promise<Product> {
    const product = await this.products.findOneBy({ id, isActive: true });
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
  create(dto: CreateProductDto): Promise<Product> {
    // Fields are copied one by one: spreading a DTO class instance is flagged by the linter
    const product = this.products.create({
      name: dto.name,
      description: dto.description ?? null,
      price: dto.price,
      stock: dto.stock,
      imageUrl: dto.imageUrl ?? null,
      isActive: true,
    });
    return this.products.save(product);
  }

  /** Only the fields sent by the client change. */
  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    const product = await this.findById(id);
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
}
