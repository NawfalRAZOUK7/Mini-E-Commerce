import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { JwtPayload } from '../auth/auth.types';
import { routeLabel } from './metrics';

/** One line per request (#95), in the same shape as the JSON logs of Nest. */
export interface RequestLogEntry {
  level: 'log' | 'warn' | 'error';
  pid: number;
  timestamp: number;
  context: 'HTTP';
  message: string;
  requestId: string;
  method: string;
  /** The route pattern (/api/orders/:id), easy to group by. */
  route: string;
  /** The real path, without the query string. */
  path: string;
  status: number;
  durationMs: number;
  /** null for an anonymous request (catalog, login...). */
  userId: number | null;
  role: string | null;
}

/** Scraped every few seconds by Prometheus and Docker: would drown the rest. */
const QUIET_ROUTES = new Set(['/api/health', '/api/metrics']);

/** A request id sent by Nginx (or a client) is kept if it looks like one. */
const REQUEST_ID = /^[\w.-]{1,100}$/;

export function requestId(header: string | string[] | undefined): string {
  return typeof header === 'string' && REQUEST_ID.test(header)
    ? header
    : randomUUID();
}

export function requestLogEntry(
  req: Request,
  res: Response,
  id: string,
  durationMs: number,
  now = Date.now(),
): RequestLogEntry {
  const user = (req as Request & { user?: JwtPayload }).user;
  const route = routeLabel(req);
  const status = res.statusCode;
  return {
    level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'log',
    pid: process.pid,
    timestamp: now,
    context: 'HTTP',
    message: `${req.method} ${route} ${status} ${durationMs} ms`,
    requestId: id,
    method: req.method,
    route,
    path: req.originalUrl.split('?')[0],
    status,
    durationMs,
    userId: user?.sub ?? null,
    role: user?.role ?? null,
  };
}

/**
 * Express middleware: writes one JSON line per request once its response is
 * sent (the user is known by then: JwtAuthGuard has run). Gives the request id
 * back in X-Request-Id, so a client error can be found in the logs.
 */
export function requestLogMiddleware(
  write: (line: string) => void = (line) => process.stdout.write(line),
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const start = process.hrtime.bigint();
    const id = requestId(req.headers['x-request-id']);
    res.setHeader('X-Request-Id', id);
    res.on('finish', () => {
      const durationMs =
        Math.round(Number(process.hrtime.bigint() - start) / 1e4) / 100;
      const entry = requestLogEntry(req, res, id, durationMs);
      if (QUIET_ROUTES.has(entry.route) && entry.status < 400) return;
      write(`${JSON.stringify(entry)}\n`);
    });
    next();
  };
}
