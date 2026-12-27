import type { Seed } from '../types';

interface SampleProduct {
  name: string;
  description: string;
  price: number;
  stock: number;
  /** Slug of the association that sells it (see associations.seed.ts). */
  association: string;
  /** Slug of its category (#122, see categories.seed.ts). */
  category: string;
  /** #123: a ticket for an event; the stock is the number of seats. */
  event?: { startsAt: Date; place: string };
}

/** Merchandise of a student association. One product is out of stock on purpose (UI test). */
const PRODUCTS: SampleProduct[] = [
  {
    name: 'Sweat à capuche BDE',
    description: 'Sweat brodé aux couleurs du BDE, 80 % coton.',
    price: 35,
    stock: 25,
    association: 'bde-sciences',
    category: 'vetements',
  },
  {
    name: 'T-shirt BDE',
    description: 'T-shirt coton bio, logo imprimé devant.',
    price: 15,
    stock: 40,
    association: 'bde-sciences',
    category: 'vetements',
  },
  {
    name: 'Mug UPPA',
    description: 'Mug céramique 33 cl, passe au lave-vaisselle.',
    price: 8,
    stock: 60,
    association: 'bde-sciences',
    category: 'goodies',
  },
  {
    name: 'Tote bag',
    description: 'Sac en toile pour les cours et les courses.',
    price: 10,
    stock: 50,
    association: 'humanitaire',
    category: 'goodies',
  },
  {
    name: 'Gourde inox',
    description: 'Gourde isotherme 500 ml.',
    price: 18,
    stock: 30,
    association: 'bds-anglet',
    category: 'goodies',
  },
  {
    name: 'Casquette brodée',
    description: 'Casquette réglable, logo brodé.',
    price: 14,
    stock: 20,
    association: 'bds-anglet',
    category: 'vetements',
  },
  {
    name: 'Pack de stickers',
    description: '10 stickers vinyle résistants à l’eau.',
    price: 3,
    stock: 200,
    association: 'cine-club',
    category: 'goodies',
  },
  {
    name: 'Carnet A5',
    description: 'Carnet ligné 120 pages, couverture rigide.',
    price: 6.5,
    stock: 45,
    association: 'asso-musique',
    category: 'papeterie',
  },
  {
    name: 'Place Gala de fin d’année',
    description: 'Entrée au gala, cocktail inclus.',
    price: 25,
    stock: 120,
    association: 'gala-uppa',
    category: 'billetterie',
    event: {
      startsAt: new Date('2027-06-12T18:30:00Z'),
      place: 'Casino Municipal de Biarritz',
    },
  },
  {
    name: 'Place Soirée d’intégration',
    description: 'Entrée à la soirée d’intégration.',
    price: 12,
    stock: 0,
    association: 'bde-sciences',
    category: 'billetterie',
    event: {
      startsAt: new Date('2027-09-17T19:00:00Z'),
      place: 'Campus Montaury, Anglet',
    },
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
    const categories = await dataSource
      .getRepository<{ id: number; slug: string }>('Category')
      .find();
    const categoryIds = new Map(categories.map((c) => [c.slug, c.id]));
    let created = 0;
    let moved = 0;
    let categorized = 0;
    let tickets = 0;

    for (const { association, category, event, ...product } of PRODUCTS) {
      const associationId = associationIds.get(association);
      if (associationId === undefined) {
        throw new Error(`Association "${association}" is missing`);
      }
      const categoryId = categoryIds.get(category);
      if (categoryId === undefined) {
        throw new Error(`Category "${category}" is missing`);
      }

      // Idempotent: a product with the same name is never inserted twice,
      // but it is given to its association (the migration put all of them in the BDE)
      const existing = await products.findOneBy({ name: product.name });
      if (existing) {
        if (existing.associationId !== associationId) {
          await products.update(existing.id, { associationId });
          moved++;
        }
        // #122: a product of an older database gets its category, once
        // (a category chosen by a manager is never overwritten)
        if (existing.categoryId === null) {
          await products.update(existing.id, { categoryId });
          categorized++;
        }
        // #123: the tickets of an older database become tickets, once
        if (event && existing.type !== 'TICKET') {
          await products.update(existing.id, {
            type: 'TICKET',
            eventStartsAt: event.startsAt,
            eventPlace: event.place,
          });
          tickets++;
        }
        continue;
      }
      await products.insert({
        ...product,
        associationId,
        categoryId,
        imageUrl: null,
        isActive: true,
        ...(event
          ? {
              type: 'TICKET',
              eventStartsAt: event.startsAt,
              eventPlace: event.place,
            }
          : {}),
      });
      created++;
    }

    console.log(
      `  + ${created} created, ${moved} moved to their association, ${categorized} given a category, ${tickets} made tickets, ${PRODUCTS.length - created} already present`,
    );
  },
};
