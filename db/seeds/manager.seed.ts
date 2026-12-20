import { hash } from 'bcryptjs';
import type { Seed } from '../types';

const DEFAULT_EMAIL = 'manager@mini-ecommerce.local';
const DEFAULT_PASSWORD = 'Manager123!';
const ASSOCIATION_SLUG = 'bde-sciences';

/**
 * Creates a demo manager for "BDE Sciences" (BR11: a manager belongs to an association).
 * Credentials come from SEED_MANAGER_EMAIL / SEED_MANAGER_PASSWORD.
 */
export const managerSeed: Seed = {
  name: 'manager user',

  async run(dataSource) {
    const email = process.env.SEED_MANAGER_EMAIL || DEFAULT_EMAIL;
    const password = process.env.SEED_MANAGER_PASSWORD || DEFAULT_PASSWORD;
    const users = dataSource.getRepository('User');

    if (await users.existsBy({ email })) {
      console.log(`  - ${email} already exists, skipped`);
      return;
    }

    const association = await dataSource
      .getRepository<{ id: number; slug: string }>('Association')
      .findOneBy({ slug: ASSOCIATION_SLUG });
    if (!association) {
      throw new Error(`Association "${ASSOCIATION_SLUG}" is missing`);
    }

    if (password === DEFAULT_PASSWORD) {
      console.warn(
        '  ! SEED_MANAGER_PASSWORD is not set: using the default dev password',
      );
    }

    await users.insert({
      email,
      passwordHash: await hash(password, 10),
      firstName: 'Sami',
      lastName: 'BDE',
      role: 'MANAGER',
      associationId: association.id,
    });
    console.log(`  + created ${email}`);
  },
};
