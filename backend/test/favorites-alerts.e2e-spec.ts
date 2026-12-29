import type { NestExpressApplication } from '@nestjs/platform-express';
import { MailService } from '../src/mail/mail.service';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  loginManager,
  newCustomer,
  product,
} from './helpers';

/** #88 favorites and #125 back-in-stock alerts, on a real database. */
describe('Favorites and back-in-stock alerts on a real database (#88, #125)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let manager: string;

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    manager = await loginManager(http);
  });
  afterAll(() => app.close());

  it('keeps favorites once each, the last first, and only for a customer', async () => {
    const { token } = await newCustomer(http, 'fav');
    const mug = await product(http, 'Mug UPPA');
    const sweat = await product(http, 'Sweat à capuche BDE');

    for (const id of [mug.id, sweat.id, mug.id]) {
      await http.put(`/api/favorites/${id}`).set(bearer(token)).expect(204);
    }
    const list = await http
      .get('/api/favorites')
      .set(bearer(token))
      .expect(200);
    expect((list.body as { name: string }[]).map((p) => p.name)).toEqual([
      'Sweat à capuche BDE',
      'Mug UPPA',
    ]);

    await http
      .delete(`/api/favorites/${sweat.id}`)
      .set(bearer(token))
      .expect(204);
    await http
      .delete(`/api/favorites/${sweat.id}`)
      .set(bearer(token))
      .expect(204);
    const after = await http
      .get('/api/favorites')
      .set(bearer(token))
      .expect(200);
    expect(after.body).toHaveLength(1);

    await http.put('/api/favorites/999999').set(bearer(token)).expect(404);
    await http.get('/api/favorites').set(bearer(manager)).expect(403);
    await http.get('/api/favorites').expect(401);
  });

  it('emails once who waited for a product, when its stock comes back', async () => {
    const created = (
      await http
        .post('/api/products')
        .set(bearer(manager))
        .send({ name: `Bonnet ${Date.now()}`, price: 12, stock: 0 })
        .expect(201)
    ).body as { id: number; name: string };
    const { token, email } = await newCustomer(http, 'alert');
    const send = jest.spyOn(app.get(MailService), 'send');
    send.mockClear();

    await http
      .put(`/api/stock-alerts/${created.id}`)
      .set(bearer(token))
      .expect(204);
    await http
      .put(`/api/stock-alerts/${created.id}`)
      .set(bearer(token))
      .expect(204);
    const mine = await http
      .get('/api/stock-alerts')
      .set(bearer(token))
      .expect(200);
    expect(mine.body).toEqual([created.id]);

    await http
      .patch(`/api/products/${created.id}`)
      .set(bearer(manager))
      .send({ stock: 5 })
      .expect(200);
    // The emails follow the answer: wait for them
    for (let i = 0; i < 20 && send.mock.calls.length === 0; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: email,
        subject: `De retour : ${created.name}`,
      }),
    );
    // Told once: the request is gone, and it cannot be asked while in stock
    expect(
      (await http.get('/api/stock-alerts').set(bearer(token))).body,
    ).toEqual([]);
    await http
      .put(`/api/stock-alerts/${created.id}`)
      .set(bearer(token))
      .expect(409);
  });
});
