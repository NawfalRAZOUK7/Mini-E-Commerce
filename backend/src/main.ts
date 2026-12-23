import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule, ObserveInstrument } from './app.module';
import { httpMetricsMiddleware } from './monitoring/metrics';
import { uploadsDir, UPLOADS_URL } from './products/product-image';
import { corsOptions, HELMET_OPTIONS } from './security';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });

  app.setGlobalPrefix('api');

  // #111: security headers on every answer (photos included), CORS only for the frontend origins
  app.use(helmet(HELMET_OPTIONS));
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

  // Every request body is checked against its DTO (class-validator decorators).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // drop properties that are not declared in the DTO
      forbidNonWhitelisted: true, // ...and answer 400 if the client sends some
      transform: true, // turn the plain JSON body into a DTO instance
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
