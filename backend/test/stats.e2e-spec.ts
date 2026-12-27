import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  loginAdmin,
  loginManager,
  newCustomer,
  product,
} from './helpers';

interface Stats {
  period: { days: number; from: string; to: string };
  revenue: number;
  orders: number;
  customers: number;
  byStatus: Record<string, number>;
  daily: { date: string; orders: number; revenue: number }[];
  topProducts: { name: string; quantity: number }[];
  lowStock: number;
  associations?: { slug: string; orders: number; revenue: number }[];
}

/** #84, #92: the dashboards on a real database; other tests add orders too. */
describe('Dashboards on a real database (#84, #92)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let admin: string;
  let manager: string;

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    admin = await loginAdmin(http);
    manager = await loginManager(http);
  });
  afterAll(() => app.close());

  const stats = async (token: string, days?: number): Promise<Stats> =>
    (
      await http
        .get('/api/stats')
        .query(days ? { days } : {})
        .set(bearer(token))
        .expect(200)
    ).body as Stats;

  it('counts a new order, and forgets it once cancelled', async () => {
    const before = await stats(manager);
    const { token: customer } = await newCustomer(http, 'stats');
    const mug = await product(http, 'Mug UPPA'); // BDE Sciences, the manager's
    const [order] = (
      await http
        .post('/api/orders')
        .set(bearer(customer))
        .send({
          items: [{ productId: mug.id, quantity: 3 }],
          paymentToken: 'tok_visa',
        })
        .expect(201)
    ).body as { id: number; totalAmount: number }[];

    const after = await stats(manager);
    expect(after.orders).toBe(before.orders + 1);
    expect(after.revenue).toBeCloseTo(before.revenue + order.totalAmount, 2);
    expect(after.customers).toBe(before.customers + 1);
    expect(after.byStatus.CONFIRMED).toBe(before.byStatus.CONFIRMED + 1);
    expect(after.daily.at(-1)!.orders).toBe(before.daily.at(-1)!.orders + 1);
    expect(after.topProducts.map((p) => p.name)).toContain('Mug UPPA');
    // A manager never sees the other associations
    expect(after).not.toHaveProperty('associations');

    await http
      .patch(`/api/orders/${order.id}/cancel`)
      .set(bearer(customer))
      .expect(200);
    const cancelled = await stats(manager);
    expect(cancelled.orders).toBe(before.orders);
    expect(cancelled.revenue).toBeCloseTo(before.revenue, 2);
    expect(cancelled.byStatus.CANCELLED).toBe(before.byStatus.CANCELLED + 1);
  });

  it('gives an admin every association, and one day per day of the period', async () => {
    const all = await stats(admin, 7);
    expect(all.period.days).toBe(7);
    expect(all.daily).toHaveLength(7);
    expect(all.daily.at(-1)!.date).toBe(new Date().toISOString().slice(0, 10));
    const slugs = all.associations!.map((a) => a.slug);
    expect(slugs).toEqual(
      expect.arrayContaining(['bde-sciences', 'bds-anglet']),
    );
    // The admin's totals are the sum of the associations
    const sum = all.associations!.reduce((total, a) => total + a.orders, 0);
    expect(sum).toBe(all.orders);

    const own = await stats(manager, 7);
    expect(own.orders).toBe(
      all.associations!.find((a) => a.slug === 'bde-sciences')!.orders,
    );
  });

  it('refuses a customer (403) and another period (400)', async () => {
    const { token: customer } = await newCustomer(http, 'stats-denied');
    await http.get('/api/stats').set(bearer(customer)).expect(403);
    await http
      .get('/api/stats')
      .query({ days: 12 })
      .set(bearer(admin))
      .expect(400);
    await http.get('/api/stats').expect(401);
  });
});
