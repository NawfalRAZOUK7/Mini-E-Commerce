import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../common/decimal.transformer';
import { ProductVariant } from '../products/product-variant.entity';
import { Product } from '../products/product.entity';
import { Order } from './order.entity';

@Entity({ name: 'order_items' })
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'order_id', type: 'int' })
  orderId: number;

  /** Deleting an order deletes its lines. */
  @ManyToOne(() => Order, (order) => order.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order>;

  @Column({ name: 'product_id', type: 'int' })
  productId: number;

  /** A product that appears in an order cannot be hard-deleted (it is deactivated instead, BR6). */
  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Relation<Product>;

  /** #118: the size or colour bought; null for a product without variants. */
  @Column({ name: 'variant_id', type: 'int', nullable: true })
  variantId: number | null;

  /** If the variant is removed later, the line keeps no link (its label stays). */
  @ManyToOne(() => ProductVariant, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'variant_id',
    foreignKeyConstraintName: 'FK_order_items_variant',
  })
  variant: Relation<ProductVariant> | null;

  /** Label at purchase time ("M", "Noir"...), like the price (BR7). */
  @Column({
    name: 'variant_label',
    type: 'varchar',
    length: 60,
    nullable: true,
  })
  variantLabel: string | null;

  @Column({ type: 'int', unsigned: true })
  quantity: number;

  /** Price at purchase time, so later price changes don't rewrite history (BR7). */
  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalTransformer,
  })
  unitPrice: number;
}
