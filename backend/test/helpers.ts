import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

/** The whole API, configured as in main.ts, on the real database. */
export async function createTestApp(): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: ['error'],
  });
  configureApp(app);
  await app.init();
  return app;
}

export type Api = ReturnType<typeof request>;

export function api(app: NestExpressApplication): Api {
  return request(app.getHttpServer() as App);
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

/** A new email on every run: the tests share the seeded database. */
export function uniqueEmail(prefix: string): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${id}@example.com`;
}

export async function login(
  http: Api,
  email: string,
  password: string,
): Promise<string> {
  const res = await http
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  return (res.body as { accessToken: string }).accessToken;
}

/** The accounts created by the seeds (passwords from the environment). */
export const loginAdmin = (http: Api) =>
  login(http, 'admin@mini-ecommerce.local', process.env.SEED_ADMIN_PASSWORD!);
export const loginManager = (http: Api) =>
  login(
    http,
    'manager@mini-ecommerce.local',
    process.env.SEED_MANAGER_PASSWORD!,
  );

/** Registers a new customer and returns its token. */
export async function newCustomer(
  http: Api,
  prefix = 'customer',
  password = 'customer-password',
): Promise<{ token: string; email: string; password: string }> {
  const email = uniqueEmail(prefix);
  const res = await http
    .post('/api/auth/register')
    .send({ email, password, firstName: 'Test', lastName: 'Client' })
    .expect(201);
  return {
    token: (res.body as { accessToken: string }).accessToken,
    email,
    password,
  };
}

interface CatalogProduct {
  id: number;
  name: string;
  price: number;
  stock: number;
  association: { slug: string };
}

/** A seeded product, found by the start of its name. */
export async function product(
  http: Api,
  name: string,
): Promise<CatalogProduct> {
  const res = await http.get('/api/products').query({ q: name }).expect(200);
  const found = (res.body as CatalogProduct[]).find((p) =>
    p.name.startsWith(name),
  );
  if (!found) throw new Error(`Seeded product "${name}" not found`);
  return found;
}

export async function stockOf(http: Api, id: number): Promise<number> {
  const res = await http.get(`/api/products/${id}`).expect(200);
  return (res.body as { stock: number }).stock;
}
