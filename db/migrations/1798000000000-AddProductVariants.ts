import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.7.0 (#118): sizes and colours of a product, each with its own stock.
 * An order line remembers the variant (and its label, if the variant is
 * renamed or removed later). Products without variants work as before.
 */
export class AddProductVariants1798000000000 implements MigrationInterface {
  name = 'AddProductVariants1798000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`product_variants\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`product_id\` int NOT NULL,
                \`label\` varchar(60) NOT NULL,
                \`price_delta\` decimal(10, 2) NOT NULL DEFAULT '0.00',
                \`stock\` int UNSIGNED NOT NULL DEFAULT '0',
                \`is_active\` tinyint NOT NULL DEFAULT 1,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                UNIQUE INDEX \`UQ_product_variants_label\` (\`product_id\`, \`label\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`product_variants\`
            ADD CONSTRAINT \`FK_product_variants_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`order_items\`
            ADD \`variant_id\` int NULL,
            ADD \`variant_label\` varchar(60) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`order_items\`
            ADD CONSTRAINT \`FK_order_items_variant\` FOREIGN KEY (\`variant_id\`) REFERENCES \`product_variants\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`order_items\` DROP FOREIGN KEY \`FK_order_items_variant\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`order_items\` DROP COLUMN \`variant_label\`, DROP COLUMN \`variant_id\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`product_variants\` DROP FOREIGN KEY \`FK_product_variants_product\`
        `);
    await queryRunner.query(`
            DROP TABLE \`product_variants\`
        `);
  }
}
