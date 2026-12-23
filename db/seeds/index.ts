import type { Seed } from '../types';
import { adminSeed } from './admin.seed';
import { associationsSeed } from './associations.seed';
import { managerSeed } from './manager.seed';
import { productsSeed } from './products.seed';
import { variantsSeed } from './variants.seed';

/** Seeds run in this order: associations first, everything else points to them. */
export const seeds: Seed[] = [
  associationsSeed,
  adminSeed,
  managerSeed,
  productsSeed,
  variantsSeed,
];
