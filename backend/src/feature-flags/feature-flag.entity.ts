import {
  Column,
  Entity,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { FeatureFlagAssociation } from './feature-flag-association.entity';

/**
 * #205: a feature that can be switched on or off without a new deployment.
 * Off: nobody sees it. On with no association: everyone. On with associations:
 * only the shops of these associations.
 */
@Entity({ name: 'feature_flags' })
export class FeatureFlag {
  /** Used in the code: @Feature('promo-codes'), useFeatures().isOn('promo-codes') */
  @PrimaryColumn({ type: 'varchar', length: 60 })
  key: string;

  @Column({ type: 'varchar', length: 255 })
  description: string;

  @Column({ type: 'boolean', default: false })
  enabled: boolean;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => FeatureFlagAssociation, (link) => link.flag)
  associations: Relation<FeatureFlagAssociation[]>;
}
