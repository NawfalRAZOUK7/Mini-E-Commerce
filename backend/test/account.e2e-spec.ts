import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  loginManager,
  newCustomer,
  product,
} from './helpers';

describe('My account on a real database (#109, #124, #87)', () => {
  let app: NestExpressApplication;
  let http: Api;

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
  });
  afterAll(() => app.close());

  it('exports the data of the customer, with their orders', async () => {
    const { token, email } = await newCustomer(http, 'export');
    const res = await http
      .get('/api/account/export')
      .set(bearer(token))
      .expect(200);
    expect(res.body.account).toMatchObject({ email });
    expect(res.body.account).not.toHaveProperty('passwordHash');
  });

  it('keeps an account with an open order, deletes it once the order is closed', async () => {
    const { token, email, password } = await newCustomer(http, 'delete');
    const mug = await product(http, 'Mug UPPA');
    const [order] = (
      await http
        .post('/api/orders')
        .set(bearer(token))
        .send({
          items: [{ productId: mug.id, quantity: 1 }],
          paymentToken: 'tok_visa',
        })
        .expect(201)
    ).body as { id: number }[];

    const remove = () =>
      http.delete('/api/account').set(bearer(token)).send({ password });

    await http
      .delete('/api/account')
      .set(bearer(token))
      .send({ password: 'wrong-password' })
      .expect(400);
    await remove().expect(409); // the order is still CONFIRMED
    await http
      .patch(`/api/orders/${order.id}/cancel`)
      .set(bearer(token))
      .expect(200);
    await remove().expect(204);

    // The token of a deleted account is refused, the email cannot log in
    await http.get('/api/auth/me').set(bearer(token)).expect(401);
    await http.post('/api/auth/login').send({ email, password }).expect(401);

    // The order stays for the association, with an anonymised customer
    const manager = await loginManager(http);
    const orders = await http.get('/api/orders').set(bearer(manager));
    const kept = (
      orders.body as { id: number; customer: { email: string } }[]
    ).find((o) => o.id === order.id);
    expect(kept?.customer.email).toMatch(/@deleted\.invalid$/);
  });

  it('changes my name, but never my email or my role (#87)', async () => {
    const { token, email } = await newCustomer(http, 'profile');

    const res = await http
      .patch('/api/account')
      .set(bearer(token))
      .send({ firstName: '  Léa ', lastName: 'Dupont' })
      .expect(200);
    expect(res.body).toMatchObject({
      email,
      firstName: 'Léa',
      lastName: 'Dupont',
      role: 'CUSTOMER',
    });
    await http
      .patch('/api/account')
      .set(bearer(token))
      .send({ firstName: ' ' })
      .expect(400);
    await http
      .patch('/api/account')
      .set(bearer(token))
      .send({ email: 'other@example.com', role: 'ADMIN' })
      .expect(400);

    const me = await http.get('/api/auth/me').set(bearer(token)).expect(200);
    expect(me.body).toMatchObject({
      email,
      firstName: 'Léa',
      role: 'CUSTOMER',
    });
  });

  it('changes my password and ends my other sessions (#87)', async () => {
    const { token: old, email, password } = await newCustomer(http, 'password');
    // A token carries its time in seconds: the change must come a second later
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const change = (currentPassword: string, newPassword: string) =>
      http
        .post('/api/account/password')
        .set(bearer(old))
        .send({ currentPassword, newPassword });
    await change('wrong-password', 'a-new-password').expect(400);
    await change(password, 'short').expect(400);
    const res = await change(password, 'a-new-password').expect(200);
    const fresh = (res.body as { accessToken: string }).accessToken;

    // The old session ends, this one goes on with the new token
    await http.get('/api/auth/me').set(bearer(old)).expect(401);
    await http.get('/api/auth/me').set(bearer(fresh)).expect(200);
    await http.post('/api/auth/login').send({ email, password }).expect(401);
    await http
      .post('/api/auth/login')
      .send({ email, password: 'a-new-password' })
      .expect(200);
  });

  it('refuses to delete a staff account (403)', async () => {
    const manager = await loginManager(http);
    await http
      .delete('/api/account')
      .set(bearer(manager))
      .send({ password: process.env.SEED_MANAGER_PASSWORD })
      .expect(403);
  });
});
