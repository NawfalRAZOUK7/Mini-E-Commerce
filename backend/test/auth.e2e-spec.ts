import type { NestExpressApplication } from '@nestjs/platform-express';
import { MailService } from '../src/mail/mail.service';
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

  describe('forgotten password (#113)', () => {
    /** Catches the email instead of sending it, and gives the secret of its link. */
    async function linkFor(email: string): Promise<string> {
      const send = jest.spyOn(app.get(MailService), 'send');
      send.mockClear();
      await http.post('/api/auth/forgot-password').send({ email }).expect(204);
      const [mail] = send.mock.lastCall as [{ to: string; text: string }];
      expect(mail.to).toBe(email);
      return /reset-password#token=([\w-]+)/.exec(mail.text)![1];
    }

    it('says the same for an unknown email, and sends nothing', async () => {
      const send = jest.spyOn(app.get(MailService), 'send');
      send.mockClear();
      await http
        .post('/api/auth/forgot-password')
        .send({ email: uniqueEmail('nobody') })
        .expect(204);
      expect(send).not.toHaveBeenCalled();
    });

    it('sets a new password with the link, once, and ends the sessions', async () => {
      const {
        token: session,
        email,
        password,
      } = await newCustomer(http, 'forgot');
      const secret = await linkFor(email);
      // A token carries its time in seconds: the change comes a second later
      await new Promise((resolve) => setTimeout(resolve, 1100));

      await http
        .post('/api/auth/reset-password')
        .send({ token: secret, newPassword: 'short' })
        .expect(400);
      await http
        .post('/api/auth/reset-password')
        .send({ token: secret, newPassword: 'a-new-password' })
        .expect(204);

      // The link works once; the old password and the old session are over
      await http
        .post('/api/auth/reset-password')
        .send({ token: secret, newPassword: 'another-password' })
        .expect(400);
      await http.get('/api/auth/me').set(bearer(session)).expect(401);
      await http.post('/api/auth/login').send({ email, password }).expect(401);
      await http
        .post('/api/auth/login')
        .send({ email, password: 'a-new-password' })
        .expect(200);
    });

    it('keeps only the last link of an account', async () => {
      const { email } = await newCustomer(http, 'twice-forgot');
      const first = await linkFor(email);
      const second = await linkFor(email);

      await http
        .post('/api/auth/reset-password')
        .send({ token: first, newPassword: 'a-new-password' })
        .expect(400);
      await http
        .post('/api/auth/reset-password')
        .send({ token: second, newPassword: 'a-new-password' })
        .expect(204);
    });
  });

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
