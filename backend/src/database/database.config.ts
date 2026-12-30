import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { Association } from '../associations/association.entity';
import { Category } from '../categories/category.entity';
import { Favorite } from '../favorites/favorite.entity';
import { FeatureFlagAssociation } from '../feature-flags/feature-flag-association.entity';
import { FeatureFlagChange } from '../feature-flags/feature-flag-change.entity';
import { FeatureFlag } from '../feature-flags/feature-flag.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { Payment } from '../payments/payment.entity';
import { ProductVariant } from '../products/product-variant.entity';
import { Product } from '../products/product.entity';
import { StockAlert } from '../stock-alerts/stock-alert.entity';
import { User } from '../users/user.entity';

/** Reads one setting. Nest passes ConfigService; the CLI and seeds use process.env. */
export type EnvGetter = (key: string) => string | undefined;

const fromProcessEnv: EnvGetter = (key) => process.env[key];

/**
 * Migrations live in /db/migrations (repository root) and are compiled
 * into dist/db/migrations, next to dist/database.
 * Forward slashes: the glob library does not accept Windows backslashes.
 */
const MIGRATIONS_GLOB = join(
  __dirname,
  '..',
  'db',
  'migrations',
  '*.js',
).replace(/\\/g, '/');

/** Every entity is listed explicitly (no path globs). */
export const ENTITIES: NonNullable<DataSourceOptions['entities']> = [
  Association,
  Category,
  User,
  Product,
  ProductVariant,
  Order,
  OrderItem,
  Payment,
  Favorite,
  StockAlert,
  FeatureFlag,
  FeatureFlagAssociation,
  FeatureFlagChange,
];

export function buildDataSourceOptions(
  get: EnvGetter = fromProcessEnv,
): DataSourceOptions {
  const password = get('DB_PASSWORD');
  if (!password) {
    throw new Error('DB_PASSWORD is not set (see .env.example)');
  }

  return {
    type: 'mysql',
    host: get('DB_HOST') ?? 'localhost',
    port: Number(get('DB_PORT') ?? 3306),
    username: get('DB_USER') ?? 'app',
    password,
    database: get('DB_NAME') ?? 'mini_ecommerce',
    charset: 'utf8mb4_unicode_ci',
    timezone: 'Z',
    entities: ENTITIES,
    migrations: [MIGRATIONS_GLOB],
    migrationsTableName: 'migrations',
    // The schema only changes through migrations (docs/conception/09-decisions.md, D4)
    synchronize: false,
    // mysql2 >= 3.26 only fetches the server RSA key without TLS when allowed (D13)
    extra: {
      allowPublicKeyRetrieval: get('DB_ALLOW_PUBLIC_KEY_RETRIEVAL') === 'true',
    },
  };
}
