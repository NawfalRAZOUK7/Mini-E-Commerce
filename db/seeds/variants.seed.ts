import type { Seed } from '../types';

interface SampleVariant {
  label: string;
  stock: number;
  priceDelta?: number;
}

/**
 * #118: sizes of the clothes, each with its own stock (BR16).
 * The stock of each product becomes the sum of its sizes.
 */
const SIZES: Record<string, SampleVariant[]> = {
  'Sweat à capuche BDE': [
    { label: 'S', stock: 5 },
    { label: 'M', stock: 8 },
    { label: 'L', stock: 8 },
    { label: 'XL', stock: 4, priceDelta: 2 },
  ],
  'T-shirt BDE': [
    { label: 'S', stock: 10 },
    { label: 'M', stock: 15 },
    { label: 'L', stock: 12 },
    { label: 'XL', stock: 3 },
  ],
};

export const variantsSeed: Seed = {
  name: 'sample sizes',

  async run(dataSource) {
    const products = dataSource.getRepository<{
      id: number;
      name: string;
      stock: number;
    }>('Product');
    const variants = dataSource.getRepository('ProductVariant');
    let created = 0;

    for (const [name, sizes] of Object.entries(SIZES)) {
      const product = await products.findOneBy({ name });
      // Idempotent: a product that already has variants (seeded or edited
      // by its association) is left as it is
      if (!product || (await variants.countBy({ productId: product.id })) > 0) {
        continue;
      }
      await variants.insert(
        sizes.map((size) => ({
          productId: product.id,
          priceDelta: 0,
          isActive: true,
          ...size,
        })),
      );
      await products.update(product.id, {
        stock: sizes.reduce((sum, size) => sum + size.stock, 0),
      });
      created += sizes.length;
    }

    console.log(`  + ${created} sizes created`);
  },
};
