import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../common/decimal.transformer';
import { Product } from './product.entity';

/**
 * #118: one size or colour of a product, with its own stock (BR16).
 * When a product has active variants, the customer must choose one, and
 * the stock of the product is the sum of the stock of its active variants.
 */
@Entity({ name: 'product_variants' })
@Unique('UQ_product_variants_label', ['productId', 'label'])
export class ProductVariant {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'product_id', type: 'int' })
  productId: number;

  @ManyToOne(() => Product, (product) => product.variants, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'FK_product_variants_product',
  })
  product: Relation<Product>;

  /** What the customer chooses: "M", "Noir", "Noir / L"... */
  @Column({ type: 'varchar', length: 60 })
  label: string;

  /** Added to the price of the product (may be negative, never below 0 in total). */
  @Column({
    name: 'price_delta',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  priceDelta: number;

  /** Unsigned: the database itself refuses a negative stock (BR8). */
  @Column({ type: 'int', unsigned: true, default: 0 })
  stock: number;

  /** false = no longer sold; kept for the past orders that name it. */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
