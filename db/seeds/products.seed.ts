import type { Seed } from '../types';

interface SampleProduct {
  name: string;
  description: string;
  price: number;
  stock: number;
  /** Slug of the association that sells it (see associations.seed.ts). */
  association: string;
}

/** Merchandise of a student association. One product is out of stock on purpose (UI test). */
const PRODUCTS: SampleProduct[] = [
  {
    name: 'Sweat à capuche BDE',
    description: 'Sweat brodé aux couleurs du BDE, 80 % coton.',
    price: 35,
    stock: 25,
    association: 'bde-sciences',
  },
  {
    name: 'T-shirt BDE',
    description: 'T-shirt coton bio, logo imprimé devant.',
    price: 15,
    stock: 40,
    association: 'bde-sciences',
  },
  {
    name: 'Mug UPPA',
    description: 'Mug céramique 33 cl, passe au lave-vaisselle.',
    price: 8,
    stock: 60,
    association: 'bde-sciences',
  },
  {
    name: 'Tote bag',
    description: 'Sac en toile pour les cours et les courses.',
    price: 10,
    stock: 50,
    association: 'humanitaire',
  },
  {
    name: 'Gourde inox',
    description: 'Gourde isotherme 500 ml.',
    price: 18,
    stock: 30,
    association: 'bds-anglet',
  },
  {
    name: 'Casquette brodée',
    description: 'Casquette réglable, logo brodé.',
    price: 14,
    stock: 20,
    association: 'bds-anglet',
  },
  {
    name: 'Pack de stickers',
    description: '10 stickers vinyle résistants à l’eau.',
    price: 3,
    stock: 200,
    association: 'cine-club',
  },
  {
    name: 'Carnet A5',
    description: 'Carnet ligné 120 pages, couverture rigide.',
    price: 6.5,
    stock: 45,
    association: 'asso-musique',
  },
  {
    name: 'Place Gala de fin d’année',
    description: 'Entrée au gala, cocktail inclus.',
    price: 25,
    stock: 120,
    association: 'gala-uppa',
  },
  {
    name: 'Place Soirée d’intégration',
    description: 'Entrée à la soirée d’intégration.',
    price: 12,
    stock: 0,
    association: 'bde-sciences',
  },
];

export const productsSeed: Seed = {
  name: 'sample products',

  async run(dataSource) {
    const products = dataSource.getRepository('Product');
    const associations = await dataSource
      .getRepository<{ id: number; slug: string }>('Association')
      .find();
    const associationIds = new Map(associations.map((a) => [a.slug, a.id]));
    let created = 0;
    let moved = 0;

    for (const { association, ...product } of PRODUCTS) {
      const associationId = associationIds.get(association);
      if (associationId === undefined) {
        throw new Error(`Association "${association}" is missing`);
      }

      // Idempotent: a product with the same name is never inserted twice,
      // but it is given to its association (the migration put all of them in the BDE)
      const existing = await products.findOneBy({ name: product.name });
      if (existing) {
        if (existing.associationId !== associationId) {
          await products.update(existing.id, { associationId });
          moved++;
        }
        continue;
      }
      await products.insert({
        ...product,
        associationId,
        imageUrl: null,
        isActive: true,
      });
      created++;
    }

    console.log(
      `  + ${created} created, ${moved} moved to their association, ${PRODUCTS.length - created} already present`,
    );
  },
};
