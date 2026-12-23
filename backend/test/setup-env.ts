import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Integration tests (#109): the API runs on the real MySQL given by DB_*
 * (the service of the CI, or `docker compose up db` locally), migrated and seeded.
 * The defaults below only fill what the tests do not care about.
 */
process.env.JWT_SECRET ??= 'integration-tests-secret-0123456789';
// Every test logs in: the limit of #94 is checked by the smoke tests instead
process.env.AUTH_RATE_LIMIT ??= '10000';
process.env.UPLOADS_DIR ??= join(tmpdir(), 'mini-ecommerce-e2e-uploads');
// No SMTP server here: the emails of #112 are only logged
delete process.env.MAIL_HOST;
// One JSON line per request would bury the test results
process.env.LOG_REQUESTS ??= 'false';

if (!process.env.DB_PASSWORD) {
  throw new Error(
    'Integration tests need a migrated and seeded MySQL: set DB_HOST, DB_PORT, ' +
      'DB_PASSWORD, SEED_ADMIN_PASSWORD and SEED_MANAGER_PASSWORD (see README, Tests)',
  );
}
