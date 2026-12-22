import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.7.0 (#120): simulated payment. Each order placed from now on has one payment,
 * refunded when the order is cancelled. Orders placed before keep no payment.
 */
export class AddPayments1797990000000 implements MigrationInterface {
  name = 'AddPayments1797990000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`payments\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`order_id\` int NOT NULL,
                \`reference\` varchar(40) NOT NULL,
                \`brand\` varchar(20) NOT NULL,
                \`amount\` decimal(10, 2) NOT NULL,
                \`status\` enum ('PAID', 'REFUNDED') NOT NULL DEFAULT 'PAID',
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`refunded_at\` datetime(6) NULL,
                UNIQUE INDEX \`UQ_payments_order\` (\`order_id\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`payments\`
            ADD CONSTRAINT \`FK_payments_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`payments\` DROP FOREIGN KEY \`FK_payments_order\`
        `);
    await queryRunner.query(`
            DROP TABLE \`payments\`
        `);
  }
}
