import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.10.0 (#113): reset of a forgotten password by email. A user has at most
 * one link at a time: only the SHA-256 hash of its secret is stored, with the
 * end of its validity.
 */
export class AddUserPasswordReset1798500000000 implements MigrationInterface {
  name = 'AddUserPasswordReset1798500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD \`password_reset_hash\` char(64) NULL,
            ADD \`password_reset_expires_at\` datetime(6) NULL
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX \`UQ_users_password_reset_hash\` ON \`users\` (\`password_reset_hash\`)
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX \`UQ_users_password_reset_hash\` ON \`users\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\`
            DROP COLUMN \`password_reset_expires_at\`,
            DROP COLUMN \`password_reset_hash\`
        `);
  }
}
