import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './product.entity';

@Injectable()
export class ProductsService {
  constructor(@InjectRepository(Product) private readonly products: Repository<Product>) {}

  /** US1: the catalog only lists active products (BR6), sorted by name. */
  findActive(): Promise<Product[]> {
    return this.products.find({ where: { isActive: true }, order: { name: 'ASC' } });
  }

  /** US2: an unknown or deactivated product is "not found" for the public. */
  async findActiveById(id: number): Promise<Product> {
    const product = await this.products.findOneBy({ id, isActive: true });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return product;
  }
}
