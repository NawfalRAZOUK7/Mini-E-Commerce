import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import { backInStockMail } from '../mail/back-in-stock.mail';
import { MailService } from '../mail/mail.service';
import { Product } from '../products/product.entity';
import { StockAlert } from './stock-alert.entity';

/**
 * #125: "tell me when it is back". A customer asks while a product is out of
 * stock; when its stock goes up (the staff, a size, a cancelled order), each
 * customer waiting gets one email, and the request is removed.
 */
@Injectable()
export class StockAlertsService {
  private readonly logger = new Logger(StockAlertsService.name);
  private readonly appUrl: string;

  constructor(
    @InjectRepository(StockAlert)
    private readonly alerts: Repository<StockAlert>,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.appUrl = (
      config.get<string>('APP_URL') ?? 'http://localhost:8081'
    ).replace(/\/+$/, '');
  }

  /** The products I wait for (their ids), to show the button as pressed. */
  async mine(userId: number): Promise<number[]> {
    const rows = await this.alerts.find({
      where: { userId },
      select: { productId: true },
    });
    return rows.map((row) => row.productId);
  }

  /**
   * Waits for a product on sale and out of stock. 404 unknown or not on sale,
   * 409 still in stock (nothing to wait for). Asking twice changes nothing.
   */
  async add(userId: number, productId: number): Promise<void> {
    const product = await this.products.findOne({
      where: { id: productId, isActive: true, association: { isActive: true } },
    });
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
    if (product.stock > 0) {
      throw new ConflictException('This product is in stock');
    }
    await this.alerts
      .createQueryBuilder()
      .insert()
      .values({ userId, productId: product.id })
      .orIgnore()
      .execute();
  }

  async remove(userId: number, productId: number): Promise<void> {
    await this.alerts.delete({ userId, productId });
  }

  /**
   * Called after the stock of these products may have gone up. Those back in
   * stock, on sale, tell every customer waiting for them, once. Never throws:
   * the change of stock is already saved, the emails follow.
   */
  async notifyBackInStock(productIds: number[]): Promise<number> {
    if (productIds.length === 0) return 0;
    try {
      const waiting = await this.alerts.find({
        where: {
          productId: In([...new Set(productIds)]),
          product: {
            stock: MoreThan(0),
            isActive: true,
            association: { isActive: true },
          },
        },
        relations: { user: true, product: { association: true } },
      });
      for (const alert of waiting) {
        // Removed first: two calls at the same time cannot send it twice
        const { affected } = await this.alerts.delete({
          userId: alert.userId,
          productId: alert.productId,
        });
        if (!affected) continue;
        void this.mail.send(
          backInStockMail(
            alert.user,
            {
              name: alert.product.name,
              associationName: alert.product.association.name,
            },
            `${this.appUrl}/products/${alert.productId}`,
          ),
        );
      }
      return waiting.length;
    } catch (error) {
      this.logger.warn(
        `Back-in-stock emails not sent: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }
}
