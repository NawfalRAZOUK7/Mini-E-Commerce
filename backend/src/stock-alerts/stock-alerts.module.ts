import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module';
import { Product } from '../products/product.entity';
import { StockAlert } from './stock-alert.entity';
import { StockAlertsController } from './stock-alerts.controller';
import { StockAlertsService } from './stock-alerts.service';

/**
 * #125: back-in-stock alerts. Needs no other module of the shop: the products
 * and the orders modules call it when a stock may have gone up.
 */
@Module({
  imports: [TypeOrmModule.forFeature([StockAlert, Product]), MailModule],
  controllers: [StockAlertsController],
  providers: [StockAlertsService],
  exports: [StockAlertsService],
})
export class StockAlertsModule {}
