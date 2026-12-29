import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.10.0 (#125): "tell me when it is back": a customer waits for a product
 * out of stock, once per product. The row is removed once the email is sent.
 */
export class AddStockAlerts1798800000000 implements MigrationInterface {
  name = 'AddStockAlerts1798800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`stock_alerts\` (
                \`user_id\` int NOT NULL,
                \`product_id\` int NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                INDEX \`IDX_stock_alerts_product\` (\`product_id\`),
                PRIMARY KEY (\`user_id\`, \`product_id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`stock_alerts\`
            ADD CONSTRAINT \`FK_stock_alerts_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION,
            ADD CONSTRAINT \`FK_stock_alerts_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE \`stock_alerts\``);
  }
}
