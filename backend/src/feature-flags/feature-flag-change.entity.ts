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
import { User } from '../users/user.entity';
import { FeatureFlag } from './feature-flag.entity';

/**
 * #237: one change of a flag from the admin page: who, when, before and after.
 * Associations are kept as "1,4" (null: everyone), the way they were at that time.
 */
@Entity({ name: 'feature_flag_changes' })
@Index('IDX_feature_flag_changes_flag', ['flagKey'])
@Index('IDX_feature_flag_changes_user', ['userId'])
export class FeatureFlagChange {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'flag_key', type: 'varchar', length: 60 })
  flagKey: string;

  @ManyToOne(() => FeatureFlag, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'flag_key',
    foreignKeyConstraintName: 'FK_feature_flag_changes_flag',
  })
  flag: Relation<FeatureFlag>;

  /** The admin; null once that account is gone. */
  @Column({ name: 'user_id', type: 'int', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_feature_flag_changes_user',
  })
  user: Relation<User> | null;

  @Column({ name: 'enabled_before', type: 'boolean' })
  enabledBefore: boolean;

  @Column({ name: 'enabled_after', type: 'boolean' })
  enabledAfter: boolean;

  @Column({
    name: 'associations_before',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  associationsBefore: string | null;

  @Column({
    name: 'associations_after',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  associationsAfter: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
