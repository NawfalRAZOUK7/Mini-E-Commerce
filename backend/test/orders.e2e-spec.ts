import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  loginManager,
  newCustomer,
  product,
  stockOf,
} from './helpers';

interface Order {
  id: number;
  status: string;
  totalAmount: number;
  association: { slug: string };
  payment: { status: string } | null;
  pickupCode: string | null;
}

describe('Checkout and order statuses on a real database (#109)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let customer: string;
  let manager: string;
  let mug: { id: number; price: number };
  let gourde: { id: number; price: number };

  const checkout = (items: object[], paymentToken = 'tok_visa') =>
    http
      .post('/api/orders')
      .set(bearer(customer))
      .send({ items, paymentToken });

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    customer = (await newCustomer(http, 'orders')).token;
    manager = await loginManager(http);
    mug = await product(http, 'Mug UPPA'); // BDE Sciences
    gourde = await product(http, 'Gourde inox'); // BDS Anglet
  });
  afterAll(() => app.close());

  it('splits a cart into one paid order per association and takes the stock (BR13, BR15)', async () => {
    const mugStock = await stockOf(http, mug.id);
    const gourdeStock = await stockOf(http, gourde.id);

    const res = await checkout([
      { productId: mug.id, quantity: 2 },
      { productId: gourde.id, quantity: 1 },
    ]).expect(201);

    const orders = res.body as Order[];
    expect(orders.map((o) => o.association.slug).sort()).toEqual([
      'bde-sciences',
      'bds-anglet',
    ]);
    expect(orders.every((o) => o.status === 'CONFIRMED')).toBe(true);
    expect(orders.every((o) => o.payment?.status === 'PAID')).toBe(true);
    const bde = orders.find((o) => o.association.slug === 'bde-sciences');
    expect(bde?.totalAmount).toBeCloseTo(2 * mug.price);

    expect(await stockOf(http, mug.id)).toBe(mugStock - 2);
    expect(await stockOf(http, gourde.id)).toBe(gourdeStock - 1);
  });

  it('orders nothing when the card is declined (402)', async () => {
    const stock = await stockOf(http, mug.id);
    const before = await http.get('/api/orders/me').set(bearer(customer));
    await checkout([{ productId: mug.id, quantity: 1 }], 'tok_declined').expect(
      402,
    );
    expect(await stockOf(http, mug.id)).toBe(stock);
    const after = await http.get('/api/orders/me').set(bearer(customer));
    expect(after.body).toHaveLength((before.body as Order[]).length);
  });

  it('refuses more than the stock (409)', async () => {
    const stock = await stockOf(http, gourde.id);
    await checkout([{ productId: gourde.id, quantity: stock + 1 }]).expect(409);
    expect(await stockOf(http, gourde.id)).toBe(stock);
  });

  it('shows a manager only the orders of their association', async () => {
    const [placed] = (
      await checkout([{ productId: gourde.id, quantity: 1 }]).expect(201)
    ).body as Order[];
    const res = await http.get('/api/orders').set(bearer(manager)).expect(200);
    const orders = res.body as Order[];
    expect(orders.some((o) => o.id === placed.id)).toBe(false);
    expect(orders.every((o) => o.association.slug === 'bde-sciences')).toBe(
      true,
    );
    await http
      .patch(`/api/orders/${placed.id}/status`)
      .set(bearer(manager))
      .send({ status: 'READY' })
      .expect(403);
  });

  it('follows CONFIRMED -> READY -> PICKED_UP, and no step back (BR14)', async () => {
    const [order] = (
      await checkout([{ productId: mug.id, quantity: 1 }]).expect(201)
    ).body as Order[];
    const status = (value: string) =>
      http
        .patch(`/api/orders/${order.id}/status`)
        .set(bearer(manager))
        .send({ status: value });

    await status('PICKED_UP').expect(409); // must be READY first
    await status('READY').expect(200);
    // #119: the pickup code is shown to the customer, not to the staff
    const mine = await http.get('/api/orders/me').set(bearer(customer));
    const ready = (mine.body as Order[]).find((o) => o.id === order.id);
    expect(ready?.pickupCode).toMatch(/^[A-Z0-9]{6}$/);

    await http
      .post('/api/orders/pickup')
      .set(bearer(manager))
      .send({ code: ready?.pickupCode })
      .expect(200);
    await status('READY').expect(409);
  });

  it('lets the customer cancel a confirmed order and gives the stock back', async () => {
    const stock = await stockOf(http, mug.id);
    const [order] = (
      await checkout([{ productId: mug.id, quantity: 3 }]).expect(201)
    ).body as Order[];
    expect(await stockOf(http, mug.id)).toBe(stock - 3);

    const res = await http
      .patch(`/api/orders/${order.id}/cancel`)
      .set(bearer(customer))
      .expect(200);
    expect(res.body).toMatchObject({
      status: 'CANCELLED',
      payment: { status: 'REFUNDED' },
    });
    expect(await stockOf(http, mug.id)).toBe(stock);
    // Already cancelled: no second refund
    await http
      .patch(`/api/orders/${order.id}/cancel`)
      .set(bearer(customer))
      .expect(409);
  });

  it('serves the PDF invoice to its customer only', async () => {
    const [order] = (
      await checkout([{ productId: mug.id, quantity: 1 }]).expect(201)
    ).body as Order[];
    const pdf = await http
      .get(`/api/orders/${order.id}/invoice`)
      .set(bearer(customer))
      .expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    const other = (await newCustomer(http, 'other')).token;
    await http
      .get(`/api/orders/${order.id}/invoice`)
      .set(bearer(other))
      .expect(404);
  });
});
