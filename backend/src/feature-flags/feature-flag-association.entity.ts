import {
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Association } from '../associations/association.entity';
import { FeatureFlag } from './feature-flag.entity';

/** #205: an association a flag is limited to (none: the flag is for everyone). */
@Entity({ name: 'feature_flag_associations' })
@Index('IDX_feature_flag_associations_association', ['associationId'])
export class FeatureFlagAssociation {
  @PrimaryColumn({ name: 'flag_key', type: 'varchar', length: 60 })
  flagKey: string;

  @PrimaryColumn({ name: 'association_id', type: 'int' })
  associationId: number;

  @ManyToOne(() => FeatureFlag, (flag) => flag.associations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'flag_key',
    foreignKeyConstraintName: 'FK_feature_flag_associations_flag',
  })
  flag: Relation<FeatureFlag>;

  @ManyToOne(() => Association, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'association_id',
    foreignKeyConstraintName: 'FK_feature_flag_associations_association',
  })
  association: Relation<Association>;
}
