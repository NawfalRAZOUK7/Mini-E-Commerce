import { MigrationInterface, QueryRunner } from 'typeorm';

/** v0.10.0 (#88): the products a customer keeps aside, once each. */
export class AddFavorites1798700000000 implements MigrationInterface {
  name = 'AddFavorites1798700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`favorites\` (
                \`user_id\` int NOT NULL,
                \`product_id\` int NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                INDEX \`IDX_favorites_product\` (\`product_id\`),
                PRIMARY KEY (\`user_id\`, \`product_id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`favorites\`
            ADD CONSTRAINT \`FK_favorites_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION,
            ADD CONSTRAINT \`FK_favorites_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE \`favorites\``);
  }
}
