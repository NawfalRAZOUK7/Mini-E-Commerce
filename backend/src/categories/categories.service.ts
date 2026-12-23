import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './category.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  /** Every category, in the order of the catalog filters. */
  findAll(): Promise<Category[]> {
    return this.categories.find({ order: { position: 'ASC', name: 'ASC' } });
  }

  /**
   * Number of products on sale per category: active products of active
   * associations (BR6), like the catalog. Categories without any are absent.
   */
  async countProductsOnSale(): Promise<Map<number, number>> {
    const rows = await this.categories
      .createQueryBuilder('category')
      .innerJoin('category.products', 'product', 'product.isActive = :active', {
        active: true,
      })
      .innerJoin(
        'product.association',
        'association',
        'association.isActive = :active',
        { active: true },
      )
      .select('category.id', 'id')
      .addSelect('COUNT(product.id)', 'count')
      .groupBy('category.id')
      .getRawMany<{ id: number | string; count: number | string }>();
    // MySQL returns the COUNT as a string
    return new Map(rows.map((row) => [Number(row.id), Number(row.count)]));
  }

  exists(id: number): Promise<boolean> {
    return this.categories.existsBy({ id });
  }
}
