import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module';
import { httpMetricsMiddleware } from './monitoring/metrics';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.setGlobalPrefix('api');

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
