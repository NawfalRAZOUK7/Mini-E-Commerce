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

describe('Roles on a real database (#109)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let customer: string;
  let manager: string;
  let admin: string;

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    customer = (await newCustomer(http, 'roles')).token;
    manager = await loginManager(http);
    admin = await loginAdmin(http);
  });
  afterAll(() => app.close());

  it('lets only the admin list the users', async () => {
    await http.get('/api/users').set(bearer(customer)).expect(403);
    await http.get('/api/users').set(bearer(manager)).expect(403);
    await http.get('/api/users').set(bearer(admin)).expect(200);
  });

  it('does not let a customer manage products or orders', async () => {
    await http
      .post('/api/products')
      .set(bearer(customer))
      .send({ name: 'Hack', price: 1, stock: 1 })
      .expect(403);
    await http.get('/api/orders').set(bearer(customer)).expect(403);
  });

  it('lets only customers place orders', async () => {
    const mug = await product(http, 'Mug UPPA');
    await http
      .post('/api/orders')
      .set(bearer(manager))
      .send({
        items: [{ productId: mug.id, quantity: 1 }],
        paymentToken: 'tok_visa',
      })
      .expect(403);
  });

  it('keeps a manager to the products of their association (BR12)', async () => {
    const own = await product(http, 'Mug UPPA'); // BDE Sciences, the manager's
    const other = await product(http, 'Gourde inox'); // BDS Anglet
    await http
      .patch(`/api/products/${other.id}`)
      .set(bearer(manager))
      .send({ stock: other.stock })
      .expect(403);
    await http
      .patch(`/api/products/${own.id}`)
      .set(bearer(manager))
      .send({ stock: own.stock })
      .expect(200);
  });
});
