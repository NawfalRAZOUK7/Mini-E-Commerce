import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.7.0 (#124): a customer can delete their account (GDPR). The row stays,
 * anonymised, so the orders of the associations keep their history.
 */
export class AddUserDeletedAt1798100000000 implements MigrationInterface {
  name = 'AddUserDeletedAt1798100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\` ADD \`deleted_at\` datetime(6) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`deleted_at\`
        `);
  }
}
