import {
  Check,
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

/** #123: an item to collect, or a ticket for an event. */
export enum ProductType {
  ITEM = 'ITEM',
  TICKET = 'TICKET',
}

@Entity({ name: 'products' })
// #123: a ticket always has the date and the place of its event
@Check(
  'CHK_products_ticket_event',
  "`type` <> 'TICKET' OR (`event_starts_at` IS NOT NULL AND `event_place` IS NOT NULL)",
)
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

  /** #123: a ticket's stock is the number of seats left. */
  @Column({ type: 'enum', enum: ProductType, default: ProductType.ITEM })
  type: ProductType;

  /** #123: start of the event of a ticket (null for an item). */
  @Column({ name: 'event_starts_at', type: 'datetime', nullable: true })
  eventStartsAt: Date | null;

  @Column({ name: 'event_place', type: 'varchar', length: 150, nullable: true })
  eventPlace: string | null;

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
