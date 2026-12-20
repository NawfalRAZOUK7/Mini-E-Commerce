import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * v0.5.0 (#74): associations, the MANAGER role, and the link between
 * products / managers and their association.
 * Products that already exist are given to a first association, "BDE Sciences".
 */
export class AddAssociations1797607000000 implements MigrationInterface {
  name = 'AddAssociations1797607000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`associations\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(120) NOT NULL,
                \`slug\` varchar(120) NOT NULL,
                \`initials\` varchar(4) NOT NULL,
                \`description\` text NULL,
                \`pickup_location\` varchar(255) NULL,
                \`is_active\` tinyint NOT NULL DEFAULT 1,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                UNIQUE INDEX \`UQ_associations_name\` (\`name\`),
                UNIQUE INDEX \`UQ_associations_slug\` (\`slug\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            INSERT INTO \`associations\` (\`name\`, \`slug\`, \`initials\`, \`description\`, \`pickup_location\`)
            VALUES (
                'BDE Sciences',
                'bde-sciences',
                'BDE',
                'Le bureau des élèves de la faculté des sciences : soirées, goodies et le fameux sweat du BDE.',
                'Local du BDE, bâtiment Sciences'
            )
        `);

    // Users: the MANAGER role and the association of a manager (BR11).
    // RESTRICT, not SET NULL: MySQL refuses a CHECK on a column with a referential action
    // (an association is deactivated, never deleted)
    await queryRunner.query(`
            ALTER TABLE \`users\`
            MODIFY \`role\` enum ('CUSTOMER', 'MANAGER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER'
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\` ADD \`association_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD CONSTRAINT \`FK_users_association\` FOREIGN KEY (\`association_id\`) REFERENCES \`associations\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD CONSTRAINT \`CHK_users_manager_association\` CHECK (\`role\` <> 'MANAGER' OR \`association_id\` IS NOT NULL)
        `);

    // Products: added as nullable, filled, then made required
    await queryRunner.query(`
            ALTER TABLE \`products\` ADD \`association_id\` int NULL
        `);
    await queryRunner.query(`
            UPDATE \`products\`
            SET \`association_id\` = (SELECT \`id\` FROM \`associations\` WHERE \`slug\` = 'bde-sciences')
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\` MODIFY \`association_id\` int NOT NULL
        `);
    await queryRunner.query(`
            CREATE INDEX \`IDX_products_association\` ON \`products\` (\`association_id\`)
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD CONSTRAINT \`FK_products_association\` FOREIGN KEY (\`association_id\`) REFERENCES \`associations\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_products_association\`
        `);
    await queryRunner.query(`
            DROP INDEX \`IDX_products_association\` ON \`products\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP COLUMN \`association_id\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP CONSTRAINT \`CHK_users_manager_association\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP FOREIGN KEY \`FK_users_association\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`association_id\`
        `);
    // Managers go back to customers: the old enum has no MANAGER value
    await queryRunner.query(`
            UPDATE \`users\` SET \`role\` = 'CUSTOMER' WHERE \`role\` = 'MANAGER'
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\`
            MODIFY \`role\` enum ('CUSTOMER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER'
        `);
    await queryRunner.query(`
            DROP TABLE \`associations\`
        `);
  }
}
