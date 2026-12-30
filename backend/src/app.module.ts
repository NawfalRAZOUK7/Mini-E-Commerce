import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AccountModule } from './account/account.module';
import { AssociationsModule } from './associations/associations.module';
import { CategoriesModule } from './categories/categories.module';
import { AuthModule } from './auth/auth.module';
import { rateLimitOptions } from './auth/rate-limit';
import { buildDataSourceOptions } from './database/database.config';
import { MonitoringModule } from './monitoring/monitoring.module';
import { OrdersModule } from './orders/orders.module';
import { FavoritesModule } from './favorites/favorites.module';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module';
import { ProductsModule } from './products/products.module';
import { StatsModule } from './stats/stats.module';
import { StockAlertsModule } from './stock-alerts/stock-alerts.module';
import { UsersModule } from './users/users.module';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Environment variables are already loaded: by --env-file in dev, by Docker Compose in containers
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildDataSourceOptions((key) => config.get<string>(key)),
    }),

    // #94: limits only the routes that use ThrottlerGuard (login, register)
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        rateLimitOptions((key) => config.get<string>(key)),
    }),

    UsersModule,
    AuthModule,
    FeatureFlagsModule,
    AssociationsModule,
    CategoriesModule,
    ProductsModule,
    OrdersModule,
    AccountModule,
    StatsModule,
    FavoritesModule,
    StockAlertsModule,
    MonitoringModule,

    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
