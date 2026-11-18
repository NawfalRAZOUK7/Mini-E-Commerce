import type { Seed } from '../types';

interface SampleProduct {
  name: string;
  description: string;
  price: number;
  stock: number;
}

/** Merchandise of a student association. One product is out of stock on purpose (UI test). */
const PRODUCTS: SampleProduct[] = [
  {
    name: 'Sweat à capuche BDE',
    description: 'Sweat brodé aux couleurs du BDE, 80 % coton.',
    price: 35,
    stock: 25,
  },
  {
    name: 'T-shirt BDE',
    description: 'T-shirt coton bio, logo imprimé devant.',
    price: 15,
    stock: 40,
  },
  {
    name: 'Mug UPPA',
    description: 'Mug céramique 33 cl, passe au lave-vaisselle.',
    price: 8,
    stock: 60,
  },
  {
    name: 'Tote bag',
    description: 'Sac en toile pour les cours et les courses.',
    price: 10,
    stock: 50,
  },
  {
    name: 'Gourde inox',
    description: 'Gourde isotherme 500 ml.',
    price: 18,
    stock: 30,
  },
  {
    name: 'Casquette brodée',
    description: 'Casquette réglable, logo brodé.',
    price: 14,
    stock: 20,
  },
  {
    name: 'Pack de stickers',
    description: '10 stickers vinyle résistants à l’eau.',
    price: 3,
    stock: 200,
  },
  {
    name: 'Carnet A5',
    description: 'Carnet ligné 120 pages, couverture rigide.',
    price: 6.5,
    stock: 45,
  },
  {
    name: 'Place Gala de fin d’année',
    description: 'Entrée au gala, cocktail inclus.',
    price: 25,
    stock: 120,
  },
  {
    name: 'Place Soirée d’intégration',
    description: 'Entrée à la soirée d’intégration.',
    price: 12,
    stock: 0,
  },
];

export const productsSeed: Seed = {
  name: 'sample products',

  async run(dataSource) {
    const products = dataSource.getRepository('Product');
    let created = 0;

    for (const product of PRODUCTS) {
      // Idempotent: a product with the same name is never inserted twice
      if (await products.existsBy({ name: product.name })) continue;
      await products.insert({ ...product, imageUrl: null, isActive: true });
      created++;
    }

    console.log(
      `  + ${created} created, ${PRODUCTS.length - created} already present`,
    );
  },
};
