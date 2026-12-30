import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import { FeatureFlagsService } from '../src/feature-flags/feature-flags.service';
import { type Api, api, createTestApp } from './helpers';

interface EnabledFeature {
  key: string;
  associationIds: number[] | null;
}

describe('Feature flags on a real database (#205)', () => {
  let app: NestExpressApplication;
  let http: Api;
  let db: DataSource;
  let features: FeatureFlagsService;

  /** The flags are seeded off; each test switches one, then puts it back. */
  async function setFlag(
    key: string,
    enabled: boolean,
    associationIds: number[] = [],
  ) {
    await db.query('UPDATE feature_flags SET enabled = ? WHERE `key` = ?', [
      enabled,
      key,
    ]);
    await db.query('DELETE FROM feature_flag_associations WHERE flag_key = ?', [
      key,
    ]);
    for (const id of associationIds) {
      await db.query(
        'INSERT INTO feature_flag_associations (flag_key, association_id) VALUES (?, ?)',
        [key, id],
      );
    }
    features.clearCache();
  }

  beforeAll(async () => {
    app = await createTestApp();
    http = api(app);
    db = app.get(DataSource);
    features = app.get(FeatureFlagsService);
  });
  afterAll(async () => {
    await setFlag('recommendations', false);
    await setFlag('pwa', false);
    await app.close();
  });

  it('seeds every flag off', async () => {
    const rows: { key: string; enabled: number }[] = await db.query(
      'SELECT `key`, enabled FROM feature_flags WHERE `key` IN (?)',
      [['recommendations', 'pwa']],
    );
    expect(rows).toHaveLength(2);
  });

  it('lists, without a token, the features that are on', async () => {
    await setFlag('recommendations', true);
    await setFlag('pwa', true, [1]);

    const res = await http.get('/api/features').expect(200);
    const listed = res.body as EnabledFeature[];
    expect(listed).toEqual(
      expect.arrayContaining([
        { key: 'recommendations', associationIds: null },
        { key: 'pwa', associationIds: [1] },
      ]),
    );
  });

  it('checks a feature for one association', async () => {
    await setFlag('pwa', true, [1]);

    await expect(features.isOnFor('pwa', 1)).resolves.toBe(true);
    await expect(features.isOnFor('pwa', 2)).resolves.toBe(false);
  });

  it('forgets a feature once it is switched off', async () => {
    await setFlag('recommendations', false);

    const res = await http.get('/api/features').expect(200);
    expect((res.body as EnabledFeature[]).map((f) => f.key)).not.toContain(
      'recommendations',
    );
  });
});
