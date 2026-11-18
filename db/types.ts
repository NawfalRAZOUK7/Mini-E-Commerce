import type { DataSource } from 'typeorm';

/**
 * A seed inserts reference or sample data.
 * Seeds must be idempotent: running them twice must not duplicate data.
 */
export interface Seed {
  /** Shown in the logs when the seed runs. */
  name: string;
  run(dataSource: DataSource): Promise<void>;
}
