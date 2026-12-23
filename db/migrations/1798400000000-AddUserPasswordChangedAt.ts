import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.10.0 (#87): a user can change their password. The date of the change
 * ends the sessions opened before it (the tokens issued earlier).
 */
export class AddUserPasswordChangedAt1798400000000 implements MigrationInterface {
  name = 'AddUserPasswordChangedAt1798400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\` ADD \`password_changed_at\` datetime(6) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`password_changed_at\`
        `);
  }
}
