import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.10.0 (#123): a product is an item or a ticket for an event. A ticket has
 * the date and the place of its event; its stock is the number of seats.
 */
export class AddProductEvent1798600000000 implements MigrationInterface {
  name = 'AddProductEvent1798600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD \`type\` enum ('ITEM', 'TICKET') NOT NULL DEFAULT 'ITEM',
            ADD \`event_starts_at\` datetime NULL,
            ADD \`event_place\` varchar(150) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD CONSTRAINT \`CHK_products_ticket_event\` CHECK (
                \`type\` <> 'TICKET'
                OR (\`event_starts_at\` IS NOT NULL AND \`event_place\` IS NOT NULL)
            )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP CONSTRAINT \`CHK_products_ticket_event\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\`
            DROP COLUMN \`event_place\`,
            DROP COLUMN \`event_starts_at\`,
            DROP COLUMN \`type\`
        `);
  }
}
