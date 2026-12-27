import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

/** The logged-in user's account: profile and password (#87), GDPR rights (export, deletion, #124). */
@Module({
  imports: [AuthModule, UsersModule, OrdersModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
