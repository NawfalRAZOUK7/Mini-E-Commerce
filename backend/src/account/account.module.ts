import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

/** #124: GDPR rights of the logged-in user (export, deletion). */
@Module({
  imports: [UsersModule, OrdersModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
