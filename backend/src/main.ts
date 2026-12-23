import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
    // #95: LOG_FORMAT=json (Docker) writes every log as one JSON line,
    // like the request lines; readable text otherwise (development)
    logger: new ConsoleLogger({ json: process.env.LOG_FORMAT === 'json' }),
  });

  configureApp(app);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
