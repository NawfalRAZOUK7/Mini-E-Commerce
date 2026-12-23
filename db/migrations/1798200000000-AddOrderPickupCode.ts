import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.7.0 (#119): when an order is READY it gets a short pickup code, shown to the
 * customer as a QR code; the association scans or types it to hand the order over.
 */
export class AddOrderPickupCode1798200000000 implements MigrationInterface {
  name = 'AddOrderPickupCode1798200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`orders\` ADD \`pickup_code\` varchar(8) NULL
        `);
    await queryRunner.query(`
            CREATE INDEX \`IDX_orders_pickup_code\` ON \`orders\` (\`pickup_code\`)
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX \`IDX_orders_pickup_code\` ON \`orders\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`orders\` DROP COLUMN \`pickup_code\`
        `);
  }
}
