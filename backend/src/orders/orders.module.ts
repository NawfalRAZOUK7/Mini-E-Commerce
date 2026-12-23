import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsModule } from '../payments/payments.module';
import { UsersModule } from '../users/users.module';
import { Order } from './order.entity';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [TypeOrmModule.forFeature([Order]), UsersModule, PaymentsModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  // For the account module (#124): export and open orders of a customer
  exports: [OrdersService],
})
export class OrdersModule {}
