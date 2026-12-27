import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssociationsModule } from '../associations/associations.module';
import { CategoriesModule } from '../categories/categories.module';
import { StockAlertsModule } from '../stock-alerts/stock-alerts.module';
import { UsersModule } from '../users/users.module';
import { ProductVariant } from './product-variant.entity';
import { Product } from './product.entity';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, ProductVariant]),
    AssociationsModule,
    CategoriesModule,
    UsersModule,
    StockAlertsModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  // Exported for the orders module (checkout reads prices and stock)
  exports: [ProductsService],
})
export class ProductsModule {}
