import type { NextFunction, Request, Response } from 'express';
import {
  collectDefaultMetrics,
  Counter,
  Histogram,
  Registry,
} from 'prom-client';

/** One registry for the whole app, read by GET /api/metrics (Prometheus format). */
export const registry = new Registry();

// CPU, memory, event loop lag, garbage collection... of the Node.js process
collectDefaultMetrics({ register: registry });

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of the HTTP requests, by method, route and status code',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

/** Business metrics: what the shop actually sells. */
export const ordersPlaced = new Counter({
  name: 'shop_orders_placed_total',
  help: 'Orders placed (simulated checkout)',
  registers: [registry],
});

export const revenueEuros = new Counter({
  name: 'shop_revenue_euros_total',
  help: 'Sum of the totals of the orders placed, in euros',
  registers: [registry],
});

export const paymentsDeclined = new Counter({
  name: 'shop_payments_declined_total',
  help: 'Checkouts refused because the simulated payment was declined',
  registers: [registry],
});

export const ordersCancelled = new Counter({
  name: 'shop_orders_cancelled_total',
  help: 'Orders cancelled, by the customer or by the association',
  registers: [registry],
});

/** #112: emails handed to the mail server, and the ones it refused (or could not be reached). */
export const mailsSent = new Counter({
  name: 'shop_mails_sent_total',
  help: 'Emails sent to customers',
  registers: [registry],
});

export const mailsFailed = new Counter({
  name: 'shop_mails_failed_total',
  help: 'Emails that could not be sent (the action itself still succeeded)',
  registers: [registry],
});

/**
 * The route pattern (/api/products/:id), not the real URL (/api/products/42):
 * one series per route, whatever the ids. Unknown URLs share one label.
 */
export function routeLabel(req: Request): string {
  const route = req.route as { path?: unknown } | undefined;
  return typeof route?.path === 'string'
    ? `${req.baseUrl}${route.path}`
    : 'unmatched';
}

/** Express middleware: times every request once its response is sent. */
export function httpMetricsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const stop = httpRequestDuration.startTimer();
  res.on('finish', () => {
    stop({
      method: req.method,
      route: routeLabel(req),
      status_code: String(res.statusCode),
    });
  });
  next();
}
