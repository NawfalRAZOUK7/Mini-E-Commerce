import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { httpMetricsMiddleware } from './monitoring/metrics';
import { requestLogMiddleware } from './monitoring/request-log';
import { DOCS_PATH, setupOpenApi } from './openapi';
import { uploadsDir, UPLOADS_URL } from './products/product-image';
import { corsOptions, DOCS_HELMET_OPTIONS, HELMET_OPTIONS } from './security';

/**
 * Everything main.ts sets on the app before it listens: prefix, security
 * headers, CORS, photos, validation, documentation. Shared with the
 * integration tests (#109), so they test the API exactly as it is served.
 */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api');

  // #111: security headers on every answer (photos included), CORS only for the frontend origins.
  // The documentation page (#93) gets a policy that lets Swagger UI load.
  const apiHeaders = helmet(HELMET_OPTIONS);
  const docsHeaders = helmet(DOCS_HELMET_OPTIONS);
  app.use((req: Request, res: Response, next: NextFunction) =>
    req.path.startsWith(`/${DOCS_PATH}`)
      ? docsHeaders(req, res, next)
      : apiHeaders(req, res, next),
  );
  app.enableCors(corsOptions((key) => process.env[key]));

  // Product photos (#82). Nginx serves them itself in Docker; this covers development
  app.useStaticAssets(uploadsDir(), {
    prefix: UPLOADS_URL,
    index: false,
    dotfiles: 'deny',
    maxAge: '7d',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });

  // Behind Nginx (Docker network, private addresses), the client IP is in
  // X-Forwarded-For: the rate limit of login and register (#94) counts per client
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');

  // Times every request for Prometheus (GET /api/metrics)
  app.use(httpMetricsMiddleware);

  // #95: one JSON line per request on stdout (LOG_REQUESTS=false to stop them)
  if (process.env.LOG_REQUESTS !== 'false') {
    app.use(requestLogMiddleware());
  }

  // Every request body is checked against its DTO (class-validator decorators).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // drop properties that are not declared in the DTO
      forbidNonWhitelisted: true, // ...and answer 400 if the client sends some
      transform: true, // turn the plain JSON body into a DTO instance
    }),
  );

  // #93: API documentation on /api/docs (SWAGGER_ENABLED=false to hide it)
  if (process.env.SWAGGER_ENABLED !== 'false') {
    setupOpenApi(app, process.env.APP_VERSION ?? 'dev');
  }
}
