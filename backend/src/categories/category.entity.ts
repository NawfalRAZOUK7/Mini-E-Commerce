import {
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Product } from '../products/product.entity';

/**
 * #122: a kind of product (clothes, goodies, tickets...), to filter the catalog.
 * Reference data created by the seeds; a product may have none.
 */
@Entity({ name: 'categories' })
@Index('UQ_categories_name', ['name'], { unique: true })
@Index('UQ_categories_slug', ['slug'], { unique: true })
export class Category {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  /** Used in URLs: /catalogue?category=vetements */
  @Column({ type: 'varchar', length: 60 })
  slug: string;

  /** Order of the filters in the catalog (smallest first). */
  @Column({ type: 'int', default: 0 })
  position: number;

  @OneToMany(() => Product, (product) => product.category)
  products: Relation<Product>[];
}
