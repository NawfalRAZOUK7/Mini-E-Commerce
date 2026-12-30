import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type Api,
  api,
  bearer,
  createTestApp,
  loginAdmin,
  loginManager,
} from './helpers';

interface AdminFeature {
  key: string;
  enabled: boolean;
  associationIds: number[] | null;
}

interface FeatureChange {
  key: string;
  before: { enabled: boolean; associationIds: number[] | null };
  after: { enabled: boolean; associationIds: number[] | null };
  by: { firstName: string } | null;
}

describe('Admin page of the feature flags on a real database (#237)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let admin: string;
  let manager: string;

  const patch = (key: string, body: object, token = admin) =>
    http.patch(`/api/features/${key}`).set(bearer(token)).send(body);

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    admin = await loginAdmin(http);
    manager = await loginManager(http);
  });
  afterAll(async () => {
    await patch('sso', { enabled: false });
    await app.close();
  });

  it('is for admins only', async () => {
    await http.get('/api/features/manage').expect(401);
    await http.get('/api/features/manage').set(bearer(manager)).expect(403);
    await http.get('/api/features/changes').set(bearer(manager)).expect(403);
    await patch('sso', { enabled: true }, manager).expect(403);
  });

  it('lists every flag, off ones too', async () => {
    const res = await http
      .get('/api/features/manage')
      .set(bearer(admin))
      .expect(200);
    const keys = (res.body as AdminFeature[]).map((flag) => flag.key);
    expect(keys).toEqual(expect.arrayContaining(['sso', 'stripe', 'pwa']));
  });

  it('turns a flag on for one association, then for everyone, then off', async () => {
    const on = await patch('sso', {
      enabled: true,
      associationIds: [1],
    }).expect(200);
    expect(on.body).toMatchObject({ key: 'sso', associationIds: [1] });
    let open = (await http.get('/api/features').expect(200))
      .body as AdminFeature[];
    expect(open).toContainEqual({ key: 'sso', associationIds: [1] });

    await patch('sso', { enabled: true }).expect(200);
    open = (await http.get('/api/features').expect(200)).body as AdminFeature[];
    expect(open).toContainEqual({ key: 'sso', associationIds: null });

    await patch('sso', { enabled: false }).expect(200);
    open = (await http.get('/api/features').expect(200)).body as AdminFeature[];
    expect(open.map((flag) => flag.key)).not.toContain('sso');
  });

  it('logs who changed what, newest first', async () => {
    await patch('sso', { enabled: true, associationIds: [2, 1] }).expect(200);

    const res = await http
      .get('/api/features/changes')
      .set(bearer(admin))
      .expect(200);
    const [last] = res.body as FeatureChange[];
    expect(last).toMatchObject({
      key: 'sso',
      before: { enabled: false, associationIds: null },
      after: { enabled: true, associationIds: [1, 2] },
    });
    expect(last.by).not.toBeNull();
  });

  it('refuses an unknown flag, an unknown association and a bad body', async () => {
    await patch('nope', { enabled: true }).expect(404);
    await patch('sso', { enabled: true, associationIds: [999999] }).expect(400);
    await patch('sso', { enabled: 'yes' }).expect(400);
    await patch('sso', { enabled: true, associationIds: [] }).expect(400);
    await patch('sso', { enabled: true, associationIds: [1, 1] }).expect(400);
  });
});
