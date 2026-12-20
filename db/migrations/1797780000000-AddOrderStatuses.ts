import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.5.0 (#77): an order goes CONFIRMED -> READY -> PICKED_UP, or CANCELLED.
 * The date of each step is kept for the timeline shown to the customer.
 */
export class AddOrderStatuses1797780000000 implements MigrationInterface {
  name = 'AddOrderStatuses1797780000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`orders\`
            MODIFY \`status\` enum ('CONFIRMED', 'READY', 'PICKED_UP', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED'
        `);
    await queryRunner.query(`
            ALTER TABLE \`orders\`
            ADD \`ready_at\` datetime(6) NULL,
            ADD \`picked_up_at\` datetime(6) NULL,
            ADD \`cancelled_at\` datetime(6) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`orders\`
            DROP COLUMN \`cancelled_at\`,
            DROP COLUMN \`picked_up_at\`,
            DROP COLUMN \`ready_at\`
        `);
    // The old enum only knows CONFIRMED and CANCELLED: a ready order is still confirmed,
    // a collected one is kept as confirmed (it was paid and not cancelled)
    await queryRunner.query(`
            UPDATE \`orders\` SET \`status\` = 'CONFIRMED' WHERE \`status\` IN ('READY', 'PICKED_UP')
        `);
    await queryRunner.query(`
            ALTER TABLE \`orders\`
            MODIFY \`status\` enum ('CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED'
        `);
  }
}
