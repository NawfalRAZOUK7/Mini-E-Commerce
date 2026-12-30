/**
 * #205: the features that can be switched on or off, one per ticket of v1.1.0 to
 * v1.3.0. The same keys are created, all off, by db/seeds/feature-flags.seed.ts.
 */
export const FEATURE_KEYS = [
  'promo-codes',
  'membership',
  'member-price',
  'reviews',
  'pickup-slots',
  'team',
  'notifications',
  'recommendations',
  'stripe',
  'sso',
  'pwa',
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

/** Metadata key of @Feature(), read by FeatureGuard. */
export const FEATURE_KEY = 'feature';
