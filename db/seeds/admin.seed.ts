import { hash } from 'bcryptjs';
import type { Seed } from '../types';

const DEFAULT_EMAIL = 'admin@mini-ecommerce.local';
const DEFAULT_PASSWORD = 'Admin123!';

/**
 * Creates the association admin (BR9: admins are never created by public sign-up).
 * Credentials come from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 */
export const adminSeed: Seed = {
  name: 'admin user',

  async run(dataSource) {
    const email = process.env.SEED_ADMIN_EMAIL || DEFAULT_EMAIL;
    const password = process.env.SEED_ADMIN_PASSWORD || DEFAULT_PASSWORD;
    const users = dataSource.getRepository('User');

    if (await users.existsBy({ email })) {
      console.log(`  - ${email} already exists, skipped`);
      return;
    }

    if (password === DEFAULT_PASSWORD) {
      console.warn(
        '  ! SEED_ADMIN_PASSWORD is not set: using the default dev password',
      );
    }

    await users.insert({
      email,
      passwordHash: await hash(password, 10),
      firstName: 'Admin',
      lastName: 'BDE',
      role: 'ADMIN',
    });
    console.log(`  + created ${email}`);
  },
};
