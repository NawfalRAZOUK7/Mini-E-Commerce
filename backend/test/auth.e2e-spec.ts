import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  newCustomer,
  uniqueEmail,
} from './helpers';

describe('Auth on a real database (#109)', () => {
  let app: NestExpressApplication;
  let http: Api;

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
  });
  afterAll(() => app.close());

  it('registers a customer, who can log in and read their account', async () => {
    const { email, password } = await newCustomer(http, 'auth');

    const login = await http
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    expect(login.body.user).toMatchObject({ email, role: 'CUSTOMER' });
    expect(login.body.user).not.toHaveProperty('passwordHash');

    const me = await http
      .get('/api/auth/me')
      .set(bearer(login.body.accessToken))
      .expect(200);
    expect(me.body).toMatchObject({ email, role: 'CUSTOMER' });
  });

  it('refuses a second account with the same email (409)', async () => {
    const { email } = await newCustomer(http, 'twice');
    await http
      .post('/api/auth/register')
      .send({
        email,
        password: 'other-password',
        firstName: 'A',
        lastName: 'B',
      })
      .expect(409);
  });

  it('refuses to create an admin through register (BR9)', async () => {
    await http
      .post('/api/auth/register')
      .send({
        email: uniqueEmail('admin'),
        password: 'some-password',
        firstName: 'A',
        lastName: 'B',
        role: 'ADMIN',
      })
      .expect(400);
  });

  it('refuses an invalid body (400)', async () => {
    await http
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: '1' })
      .expect(400);
  });

  it('gives the same answer for a wrong password and an unknown email (US7)', async () => {
    const { email } = await newCustomer(http, 'wrong');
    const wrong = await http
      .post('/api/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
    const unknown = await http
      .post('/api/auth/login')
      .send({ email: uniqueEmail('nobody'), password: 'wrong-password' })
      .expect(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('refuses a missing or forged token (401)', async () => {
    await http.get('/api/auth/me').expect(401);
    await http.get('/api/auth/me').set(bearer('not.a.jwt')).expect(401);
  });
});
