import { EventEmitter } from 'node:events';
import type { NextFunction, Request, Response } from 'express';
import { UserRole } from '../users/user.entity';
import {
  type RequestLogEntry,
  requestId,
  requestLogMiddleware,
} from './request-log';

/** #95: one JSON line per request. */
describe('requestLogMiddleware', () => {
  /** Runs one request through the middleware and returns what it logged. */
  function run(options: {
    method?: string;
    url?: string;
    routePath?: string;
    status?: number;
    user?: object;
    requestId?: string;
  }) {
    const lines: string[] = [];
    const req = {
      method: options.method ?? 'GET',
      originalUrl: options.url ?? '/api/products/42?sort=name',
      baseUrl: '',
      route: options.routePath ? { path: options.routePath } : undefined,
      headers: { 'x-request-id': options.requestId },
      user: options.user,
    } as unknown as Request;
    const headers: Record<string, string> = {};
    const res = Object.assign(new EventEmitter(), {
      statusCode: options.status ?? 200,
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
    }) as unknown as Response & EventEmitter;
    const next = jest.fn() as NextFunction;

    requestLogMiddleware((line) => lines.push(line))(req, res, next);
    expect(next).toHaveBeenCalled();
    res.emit('finish');
    return {
      lines,
      headers,
      entry: lines[0] ? (JSON.parse(lines[0]) as RequestLogEntry) : undefined,
    };
  }

  it('writes one JSON line with the method, route, status, duration and user', () => {
    const { lines, entry, headers } = run({
      routePath: '/api/products/:id',
      user: { sub: 7, email: 'a@example.com', role: UserRole.MANAGER },
    });
    expect(lines).toHaveLength(1);
    expect(lines[0].endsWith('\n')).toBe(true);
    expect(entry).toMatchObject({
      level: 'log',
      context: 'HTTP',
      method: 'GET',
      route: '/api/products/:id',
      path: '/api/products/42',
      status: 200,
      userId: 7,
      role: 'MANAGER',
    });
    expect(entry?.durationMs).toBeGreaterThanOrEqual(0);
    expect(entry?.message).toMatch(/^GET \/api\/products\/:id 200 [\d.]+ ms$/);
    expect(headers['X-Request-Id']).toBe(entry?.requestId);
  });

  it('logs an anonymous request with a null user', () => {
    const { entry } = run({ routePath: '/api/products' });
    expect(entry).toMatchObject({ userId: null, role: null });
  });

  it('logs client errors as warn and server errors as error', () => {
    expect(run({ status: 404 }).entry).toMatchObject({
      level: 'warn',
      route: 'unmatched',
    });
    expect(run({ status: 500 }).entry?.level).toBe('error');
  });

  it('skips the health check and the metrics, unless they fail', () => {
    expect(run({ routePath: '/api/metrics' }).lines).toHaveLength(0);
    expect(run({ routePath: '/api/health' }).lines).toHaveLength(0);
    expect(run({ routePath: '/api/health', status: 503 }).lines).toHaveLength(
      1,
    );
  });

  it('keeps the request id sent by Nginx', () => {
    expect(run({ requestId: 'abc-123' }).entry?.requestId).toBe('abc-123');
  });
});

describe('requestId', () => {
  it('makes a new id when none or a strange one is sent', () => {
    expect(requestId(undefined)).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestId('bad id\nwith "quotes"')).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestId(['a', 'b'])).toMatch(/^[0-9a-f-]{36}$/);
  });
});
