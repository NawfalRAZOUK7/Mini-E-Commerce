import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssociationsModule } from '../associations/associations.module';
import { UsersModule } from '../users/users.module';
import { Product } from './product.entity';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product]),
    AssociationsModule,
    UsersModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  // Exported for the orders module (checkout reads prices and stock)
  exports: [ProductsService],
})
export class ProductsModule {}
