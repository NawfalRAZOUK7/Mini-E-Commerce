import type { Seed } from '../types';
import { adminSeed } from './admin.seed';
import { associationsSeed } from './associations.seed';
import { categoriesSeed } from './categories.seed';
import { featureFlagsSeed } from './feature-flags.seed';
import { managerSeed } from './manager.seed';
import { productsSeed } from './products.seed';
import { variantsSeed } from './variants.seed';

/**
 * Seeds run in this order: associations and categories first, the products
 * point to them.
 */
export const seeds: Seed[] = [
  associationsSeed,
  categoriesSeed,
  adminSeed,
  managerSeed,
  productsSeed,
  variantsSeed,
  featureFlagsSeed,
];
