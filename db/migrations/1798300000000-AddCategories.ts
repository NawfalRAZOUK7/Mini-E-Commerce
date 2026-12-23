import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.10.0 (#122): categories of products (clothes, goodies, tickets...), to filter
 * the catalog. A product may have none; the categories themselves come from the seeds.
 */
export class AddCategories1798300000000 implements MigrationInterface {
  name = 'AddCategories1798300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`categories\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(60) NOT NULL,
                \`slug\` varchar(60) NOT NULL,
                \`position\` int NOT NULL DEFAULT 0,
                UNIQUE INDEX \`UQ_categories_name\` (\`name\`),
                UNIQUE INDEX \`UQ_categories_slug\` (\`slug\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\` ADD \`category_id\` int NULL
        `);
    await queryRunner.query(`
            CREATE INDEX \`IDX_products_category\` ON \`products\` (\`category_id\`)
        `);
    // A deleted category leaves its products without one, never deletes them
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD CONSTRAINT \`FK_products_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_products_category\`
        `);
    await queryRunner.query(`
            DROP INDEX \`IDX_products_category\` ON \`products\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP COLUMN \`category_id\`
        `);
    await queryRunner.query(`
            DROP TABLE \`categories\`
        `);
  }
}
