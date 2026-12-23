import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Association } from '../associations/association.entity';
import { decimalTransformer } from '../common/decimal.transformer';
import { Payment } from '../payments/payment.entity';
import { User } from '../users/user.entity';
import { OrderItem } from './order-item.entity';

/** BR14: CONFIRMED -> READY -> PICKED_UP; CANCELLED from CONFIRMED (or READY, by the staff). */
export enum OrderStatus {
  CONFIRMED = 'CONFIRMED',
  READY = 'READY',
  PICKED_UP = 'PICKED_UP',
  CANCELLED = 'CANCELLED',
}

@Entity({ name: 'orders' })
@Index('IDX_orders_association', ['associationId'])
@Index('IDX_orders_pickup_code', ['pickupCode'])
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, (user) => user.orders, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  /** The association that prepares the order: a cart is split into one order per association (BR13). */
  @Column({ name: 'association_id', type: 'int' })
  associationId: number;

  @ManyToOne(() => Association, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'association_id',
    foreignKeyConstraintName: 'FK_orders_association',
  })
  association: Relation<Association>;

  /** An order is created CONFIRMED, once its simulated payment succeeded (BR5, BR15). */
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.CONFIRMED })
  status: OrderStatus;

  @Column({
    name: 'total_amount',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalTransformer,
  })
  totalAmount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  /** When the association marked the order ready to collect. */
  @Column({ name: 'ready_at', type: 'datetime', precision: 6, nullable: true })
  readyAt: Date | null;

  @Column({
    name: 'picked_up_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  pickedUpAt: Date | null;

  @Column({
    name: 'cancelled_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  cancelledAt: Date | null;

  /** #119: given when the order is READY; the customer shows it (QR code) to collect. */
  @Column({ name: 'pickup_code', type: 'varchar', length: 8, nullable: true })
  pickupCode: string | null;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: ['insert'] })
  items: Relation<OrderItem[]>;

  /** BR15: the simulated payment of the order (none for orders placed before v0.7.0). */
  @OneToMany(() => Payment, (payment) => payment.order)
  payments: Relation<Payment[]>;
}
