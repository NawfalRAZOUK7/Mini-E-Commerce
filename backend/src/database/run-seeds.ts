/**
 * Runs the seeds from /db/seeds (compiled into dist/db/seeds).
 *   dev:    npm run seed
 *   Docker: docker compose exec backend npm run seed:prod
 */
import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './database.config';

interface Seed {
  name: string;
  run(dataSource: DataSource): Promise<void>;
}

async function main(): Promise<void> {
  const dataSource = await new DataSource(
    buildDataSourceOptions(),
  ).initialize();

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { seeds } = require(join(__dirname, '..', 'db', 'seeds')) as {
      seeds: Seed[];
    };

    for (const seed of seeds) {
      console.log(`Seeding ${seed.name}...`);
      await seed.run(dataSource);
    }
    console.log('Seeding done.');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
