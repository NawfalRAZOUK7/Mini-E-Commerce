import type { Seed } from '../types';

interface SampleCategory {
  name: string;
  slug: string;
  position: number;
}

/** #122: the kinds of products sold on the shop, in the order of the catalog filters. */
export const CATEGORIES: SampleCategory[] = [
  { name: 'Vêtements', slug: 'vetements', position: 1 },
  { name: 'Goodies', slug: 'goodies', position: 2 },
  { name: 'Papeterie', slug: 'papeterie', position: 3 },
  { name: 'Alimentation', slug: 'alimentation', position: 4 },
  { name: 'Billetterie', slug: 'billetterie', position: 5 },
];

export const categoriesSeed: Seed = {
  name: 'categories',

  async run(dataSource) {
    const categories = dataSource.getRepository('Category');
    let created = 0;

    for (const category of CATEGORIES) {
      // Idempotent: an existing category (same slug) is left as it is
      if (await categories.existsBy({ slug: category.slug })) continue;
      await categories.insert(category);
      created++;
    }

    console.log(
      `  + ${created} created, ${CATEGORIES.length - created} already present`,
    );
  },
};
