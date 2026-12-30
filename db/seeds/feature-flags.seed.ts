import type { Seed } from '../types';

/**
 * #205: the feature flags of v1.1.0 to v1.3.0, all off (the same keys as
 * backend/src/feature-flags/feature-keys.ts). An existing flag is left as it is:
 * running the seeds again never switches a feature off.
 */
export const FEATURE_FLAGS: { key: string; description: string }[] = [
  {
    key: 'promo-codes',
    description: 'Codes promo des associations, appliqués au paiement (#206)',
  },
  {
    key: 'membership',
    description: 'Adhésion en ligne à une association, carte d’adhérent (#207)',
  },
  {
    key: 'member-price',
    description: 'Prix adhérent sur les produits d’une association (#208)',
  },
  {
    key: 'reviews',
    description: 'Avis et notes des clients sur les produits retirés (#209)',
  },
  {
    key: 'pickup-slots',
    description: 'Créneaux de retrait choisis au paiement (#210)',
  },
  {
    key: 'team',
    description: 'Plusieurs gestionnaires par association (#211)',
  },
  {
    key: 'notifications',
    description: 'Notifications dans l’application (#212)',
  },
  {
    key: 'recommendations',
    description: 'Recommandations sur la fiche produit (#213)',
  },
  { key: 'stripe', description: 'Paiement par Stripe en mode test (#214)' },
  {
    key: 'sso',
    description: 'Connexion avec le compte de l’université (#215)',
  },
  {
    key: 'pwa',
    description: 'Application installable, billets hors ligne (#216)',
  },
];

export const featureFlagsSeed: Seed = {
  name: 'feature flags',

  async run(dataSource) {
    const flags = dataSource.getRepository('FeatureFlag');
    let created = 0;

    for (const flag of FEATURE_FLAGS) {
      if (await flags.existsBy({ key: flag.key })) continue;
      await flags.insert({ ...flag, enabled: false });
      created++;
    }

    console.log(
      `  + ${created} created, ${FEATURE_FLAGS.length - created} already present`,
    );
  },
};
