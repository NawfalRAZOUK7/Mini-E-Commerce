import type { NestExpressApplication } from '@nestjs/platform-express';
import { type Api, api, createTestApp } from './helpers';

interface CatalogProduct {
  name: string;
  price: number;
  association: { slug: string };
}

describe('Catalog on a real database (#109)', () => {
  let app: NestExpressApplication;
  let http: Api;

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
  });
  afterAll(() => app.close());

  it('is public, with the total in X-Total-Count', async () => {
    const res = await http.get('/api/products').expect(200);
    const total = Number(res.headers['x-total-count']);
    expect(total).toBeGreaterThanOrEqual(10);
    expect(res.body).toHaveLength(Math.min(total, 12));
  });

  it('searches by name, without caring about the case', async () => {
    const res = await http.get('/api/products').query({ q: 'mug' }).expect(200);
    expect((res.body as CatalogProduct[]).map((p) => p.name)).toEqual([
      'Mug UPPA',
    ]);
  });

  it('filters by association and sorts by price', async () => {
    const res = await http
      .get('/api/products')
      .query({ association: 'bds-anglet', sort: 'price_asc' })
      .expect(200);
    const products = res.body as CatalogProduct[];
    expect(products.length).toBeGreaterThan(0);
    expect(products.every((p) => p.association.slug === 'bds-anglet')).toBe(
      true,
    );
    const prices = products.map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('refuses a page size over 100 (400) and an unknown product (404)', async () => {
    await http.get('/api/products').query({ limit: 500 }).expect(400);
    await http.get('/api/products/999999').expect(404);
  });

  it('lists the associations with their number of products on sale', async () => {
    const res = await http.get('/api/associations').expect(200);
    const bds = (res.body as { slug: string; productCount: number }[]).find(
      (a) => a.slug === 'bds-anglet',
    );
    expect(bds?.productCount).toBeGreaterThan(0);
    await http.get('/api/associations/bds-anglet').expect(200);
    await http.get('/api/associations/nope').expect(404);
  });

  it('answers the health check with the database up', async () => {
    const res = await http.get('/api/health').expect(200);
    expect(res.body).toMatchObject({ database: 'up' });
  });
});
