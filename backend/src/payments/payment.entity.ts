import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../common/decimal.transformer';
import { Order } from '../orders/order.entity';

/** BR15: an order is paid once; cancelling it refunds the payment. */
export enum PaymentStatus {
  PAID = 'PAID',
  REFUNDED = 'REFUNDED',
}

/**
 * Simulated payment of one order. No card data is stored (BR5): only the
 * reference given by the simulated gateway and the card brand.
 */
@Entity({ name: 'payments' })
@Index('UQ_payments_order', ['orderId'], { unique: true })
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'order_id', type: 'int' })
  orderId: number;

  /** Deleting an order deletes its payment. */
  @ManyToOne(() => Order, (order) => order.payments, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'order_id',
    foreignKeyConstraintName: 'FK_payments_order',
  })
  order: Relation<Order>;

  /** Same reference for the orders paid together in one checkout. */
  @Column({ type: 'varchar', length: 40 })
  reference: string;

  /** visa, mastercard...: shown to the customer, never the card number. */
  @Column({ type: 'varchar', length: 20 })
  brand: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PAID })
  status: PaymentStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({
    name: 'refunded_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  refundedAt: Date | null;
}
