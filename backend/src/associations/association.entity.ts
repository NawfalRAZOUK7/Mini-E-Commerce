import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Product } from '../products/product.entity';

/** A student association that sells on the shop (BDE, BDS, clubs...). */
@Entity({ name: 'associations' })
@Index('UQ_associations_name', ['name'], { unique: true })
@Index('UQ_associations_slug', ['slug'], { unique: true })
export class Association {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** Used in URLs: /associations/bde-sciences */
  @Column({ type: 'varchar', length: 120 })
  slug: string;

  /** Short logo text when there is no image: "BDE", "BDS"... */
  @Column({ type: 'varchar', length: 4 })
  initials: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** Where customers collect their orders. */
  @Column({
    name: 'pickup_location',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  pickupLocation: string | null;

  /** false = hidden from the shop, its products included (the data is kept). */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => Product, (product) => product.association)
  products: Relation<Product[]>;
}
