import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v1.1.0 (#237): the log of the changes of the feature flags made on the admin
 * page: who, when, before and after.
 */
export class AddFeatureFlagChanges1798900100000 implements MigrationInterface {
  name = 'AddFeatureFlagChanges1798900100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`feature_flag_changes\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`flag_key\` varchar(60) NOT NULL,
                \`user_id\` int NULL,
                \`enabled_before\` tinyint NOT NULL,
                \`enabled_after\` tinyint NOT NULL,
                \`associations_before\` varchar(255) NULL,
                \`associations_after\` varchar(255) NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                INDEX \`IDX_feature_flag_changes_flag\` (\`flag_key\`),
                INDEX \`IDX_feature_flag_changes_user\` (\`user_id\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`feature_flag_changes\`
            ADD CONSTRAINT \`FK_feature_flag_changes_flag\` FOREIGN KEY (\`flag_key\`) REFERENCES \`feature_flags\`(\`key\`) ON DELETE CASCADE ON UPDATE NO ACTION,
            ADD CONSTRAINT \`FK_feature_flag_changes_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE \`feature_flag_changes\``);
  }
}
