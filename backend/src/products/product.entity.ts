import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Association } from '../associations/association.entity';
import { Category } from '../categories/category.entity';
import { decimalTransformer } from '../common/decimal.transformer';
import { ProductVariant } from './product-variant.entity';

@Entity({ name: 'products' })
@Index('IDX_products_association', ['associationId'])
@Index('IDX_products_category', ['categoryId'])
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  /** Every product is sold by one association, which prepares its orders. */
  @Column({ name: 'association_id', type: 'int' })
  associationId: number;

  @ManyToOne(() => Association, (association) => association.products, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'association_id',
    foreignKeyConstraintName: 'FK_products_association',
  })
  association: Relation<Association>;

  /** #122: optional; when its category is deleted, the product just loses it. */
  @Column({ name: 'category_id', type: 'int', nullable: true })
  categoryId: number | null;

  @ManyToOne(() => Category, (category) => category.products, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'FK_products_category',
  })
  category: Relation<Category> | null;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalTransformer,
  })
  price: number;

  /**
   * Unsigned: the database itself refuses a negative stock (BR8).
   * With active variants, it is the sum of their stock (BR16).
   */
  @Column({ type: 'int', unsigned: true, default: 0 })
  stock: number;

  @Column({ name: 'image_url', type: 'varchar', length: 500, nullable: true })
  imageUrl: string | null;

  /** false = "deleted" product (soft delete, BR6): hidden from the catalog, kept for past orders. */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /** #118: sizes or colours, each with its own stock (BR16). */
  @OneToMany(() => ProductVariant, (variant) => variant.product)
  variants: Relation<ProductVariant>[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
