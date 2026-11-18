import type { Seed } from '../types';
import { adminSeed } from './admin.seed';
import { productsSeed } from './products.seed';

/** Seeds run in this order. */
export const seeds: Seed[] = [adminSeed, productsSeed];
