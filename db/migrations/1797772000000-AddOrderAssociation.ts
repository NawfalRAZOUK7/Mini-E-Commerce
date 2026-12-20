import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.5.0 (#76): every order belongs to one association, which prepares it.
 * Existing orders take the association of their first product.
 */
export class AddOrderAssociation1797772000000 implements MigrationInterface {
  name = 'AddOrderAssociation1797772000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`orders\` ADD \`association_id\` int NULL
        `);
    await queryRunner.query(`
            UPDATE \`orders\` \`o\`
            SET \`o\`.\`association_id\` = (
                SELECT \`p\`.\`association_id\`
                FROM \`order_items\` \`i\`
                INNER JOIN \`products\` \`p\` ON \`p\`.\`id\` = \`i\`.\`product_id\`
                WHERE \`i\`.\`order_id\` = \`o\`.\`id\`
                ORDER BY \`i\`.\`id\`
                LIMIT 1
            )
        `);
    // An order without lines cannot exist, but never leave the column empty
    await queryRunner.query(`
            UPDATE \`orders\`
            SET \`association_id\` = (SELECT MIN(\`id\`) FROM \`associations\`)
            WHERE \`association_id\` IS NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`orders\` MODIFY \`association_id\` int NOT NULL
        `);
    await queryRunner.query(`
            CREATE INDEX \`IDX_orders_association\` ON \`orders\` (\`association_id\`)
        `);
    await queryRunner.query(`
            ALTER TABLE \`orders\`
            ADD CONSTRAINT \`FK_orders_association\` FOREIGN KEY (\`association_id\`) REFERENCES \`associations\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`orders\` DROP FOREIGN KEY \`FK_orders_association\`
        `);
    await queryRunner.query(`
            DROP INDEX \`IDX_orders_association\` ON \`orders\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`orders\` DROP COLUMN \`association_id\`
        `);
  }
}
