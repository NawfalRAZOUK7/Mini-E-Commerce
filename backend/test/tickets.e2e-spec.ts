import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  loginManager,
  newCustomer,
} from './helpers';

interface CatalogProduct {
  id: number;
  name: string;
  type: string;
  event: { startsAt: string; place: string } | null;
}

/** #123: tickets for events on a real database. */
describe('Event tickets on a real database (#123)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let manager: string;
  const inDays = (days: number) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    manager = await loginManager(http);
  });
  afterAll(() => app.close());

  const createTicket = (body: object) =>
    http
      .post('/api/products')
      .set(bearer(manager))
      .send({ name: `Concert ${Date.now()}`, price: 10, stock: 2, ...body });

  const catalog = async (q: string): Promise<CatalogProduct[]> =>
    (await http.get('/api/products').query({ q }).expect(200))
      .body as CatalogProduct[];

  it('shows the seeded tickets with their event', async () => {
    const [gala] = await catalog('Gala');
    expect(gala).toMatchObject({
      type: 'TICKET',
      event: { place: 'Casino Municipal de Biarritz' },
    });
  });

  it('sells a ticket: READY at once with its code, the seats go down', async () => {
    const ticket = (
      await createTicket({
        type: 'TICKET',
        eventStartsAt: inDays(10),
        eventPlace: 'Amphi A, Anglet',
      }).expect(201)
    ).body as { id: number; name: string };
    const { token } = await newCustomer(http, 'ticket');

    await http
      .post('/api/orders')
      .set(bearer(token))
      .send({
        items: [{ productId: ticket.id, quantity: 2 }],
        paymentToken: 'tok_visa',
      })
      .expect(201);

    const [order] = (
      await http.get('/api/orders/me').set(bearer(token)).expect(200)
    ).body as {
      status: string;
      pickupCode: string | null;
      items: { event: { place: string } | null }[];
    }[];
    expect(order.status).toBe('READY');
    expect(order.pickupCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(order.items[0].event).toMatchObject({ place: 'Amphi A, Anglet' });

    // Sold out: the two seats are gone
    const res = await http.get(`/api/products/${ticket.id}`).expect(200);
    expect((res.body as { stock: number }).stock).toBe(0);
  });

  it('hides a past event from the catalog and refuses to sell it', async () => {
    const ticket = (
      await createTicket({
        type: 'TICKET',
        eventStartsAt: inDays(5),
        eventPlace: 'Gymnase',
      }).expect(201)
    ).body as { id: number; name: string };
    await http
      .patch(`/api/products/${ticket.id}`)
      .set(bearer(manager))
      .send({ eventStartsAt: inDays(-1) })
      .expect(200);

    expect(await catalog(ticket.name)).toEqual([]);
    const { token } = await newCustomer(http, 'late');
    await http
      .post('/api/orders')
      .set(bearer(token))
      .send({
        items: [{ productId: ticket.id, quantity: 1 }],
        paymentToken: 'tok_visa',
      })
      .expect(409);
  });

  it('refuses a ticket without its event, and sizes on a ticket (400)', async () => {
    await createTicket({ type: 'TICKET', eventPlace: 'Gymnase' }).expect(400);
    const ticket = (
      await createTicket({
        type: 'TICKET',
        eventStartsAt: inDays(3),
        eventPlace: 'Gymnase',
      }).expect(201)
    ).body as { id: number };
    await http
      .post(`/api/products/${ticket.id}/variants`)
      .set(bearer(manager))
      .send({ label: 'VIP', stock: 1 })
      .expect(400);
  });
});
