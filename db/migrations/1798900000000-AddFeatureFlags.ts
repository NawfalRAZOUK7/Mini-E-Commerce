import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v1.1.0 (#205): feature flags. A flag is off, on for everyone, or on for some
 * associations only (rows of feature_flag_associations). The flags themselves
 * are created by the seeds, all off.
 */
export class AddFeatureFlags1798900000000 implements MigrationInterface {
  name = 'AddFeatureFlags1798900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`feature_flags\` (
                \`key\` varchar(60) NOT NULL,
                \`description\` varchar(255) NOT NULL,
                \`enabled\` tinyint NOT NULL DEFAULT 0,
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                PRIMARY KEY (\`key\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            CREATE TABLE \`feature_flag_associations\` (
                \`flag_key\` varchar(60) NOT NULL,
                \`association_id\` int NOT NULL,
                INDEX \`IDX_feature_flag_associations_association\` (\`association_id\`),
                PRIMARY KEY (\`flag_key\`, \`association_id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`feature_flag_associations\`
            ADD CONSTRAINT \`FK_feature_flag_associations_flag\` FOREIGN KEY (\`flag_key\`) REFERENCES \`feature_flags\`(\`key\`) ON DELETE CASCADE ON UPDATE NO ACTION,
            ADD CONSTRAINT \`FK_feature_flag_associations_association\` FOREIGN KEY (\`association_id\`) REFERENCES \`associations\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE \`feature_flag_associations\``);
    await queryRunner.query(`DROP TABLE \`feature_flags\``);
  }
}
