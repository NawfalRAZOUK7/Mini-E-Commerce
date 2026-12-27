import {
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

/** #125: a customer waits for a product out of stock; removed once told. */
@Entity({ name: 'stock_alerts' })
@Index('IDX_stock_alerts_product', ['productId'])
export class StockAlert {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @PrimaryColumn({ name: 'product_id', type: 'int' })
  productId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_stock_alerts_user',
  })
  user: Relation<User>;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'FK_stock_alerts_product',
  })
  product: Relation<Product>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
