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
import { Order } from '../orders/order.entity';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  /** Member of an association: manages its products and prepares its orders. */
  MANAGER = 'MANAGER',
  ADMIN = 'ADMIN',
}

@Entity({ name: 'users' })
@Index('UQ_users_email', ['email'], { unique: true })
@Index('UQ_users_password_reset_hash', ['passwordResetHash'], { unique: true })
// BR11: a manager always belongs to an association
@Check(
  'CHK_users_manager_association',
  "`role` <> 'MANAGER' OR `association_id` IS NOT NULL",
)
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  /** bcrypt hash. Never returned by default queries (select: false). */
  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    select: false,
  })
  passwordHash: string;

  @Column({ name: 'first_name', type: 'varchar', length: 100 })
  firstName: string;

  @Column({ name: 'last_name', type: 'varchar', length: 100 })
  lastName: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.CUSTOMER })
  role: UserRole;

  /** Only for managers: the association they work for. */
  @Column({ name: 'association_id', type: 'int', nullable: true })
  associationId: number | null;

  @ManyToOne(() => Association, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'association_id',
    foreignKeyConstraintName: 'FK_users_association',
  })
  association: Relation<Association> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  /**
   * #124: set when the customer deleted their account (GDPR). The row is kept,
   * anonymised, for the orders of the associations; nobody can log in with it.
   * A plain column (not @DeleteDateColumn): the orders still load their user.
   */
  @Column({
    name: 'deleted_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  deletedAt: Date | null;

  /**
   * #87: last change of the password. A token issued before it is refused,
   * so changing the password closes the sessions left open elsewhere.
   */
  @Column({
    name: 'password_changed_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
  })
  passwordChangedAt: Date | null;

  /**
   * #113: SHA-256 (hex) of the secret of the last "forgotten password" link.
   * The secret itself is only in the email. Hidden from default queries.
   */
  @Column({
    name: 'password_reset_hash',
    type: 'char',
    length: 64,
    nullable: true,
    select: false,
  })
  passwordResetHash: string | null;

  /** #113: end of the validity of that link. */
  @Column({
    name: 'password_reset_expires_at',
    type: 'datetime',
    precision: 6,
    nullable: true,
    select: false,
  })
  passwordResetExpiresAt: Date | null;

  @OneToMany(() => Order, (order) => order.user)
  orders: Relation<Order[]>;
}
