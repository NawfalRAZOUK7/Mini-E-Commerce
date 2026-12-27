import { ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { Association } from '../associations/association.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order, OrderStatus } from '../orders/order.entity';
import { Product } from '../products/product.entity';
import { type Actor } from '../users/users.service';
import { UserRole } from '../users/user.entity';
import type {
  AssociationStats,
  DailyStats,
  StatsResponse,
  TopProduct,
} from './stats.response';

/** Same threshold as the products page of the back office (#83). */
export const LOW_STOCK = 5;

const DAY = 24 * 60 * 60 * 1000;

/** Rounds an amount to the cent: sums of DECIMAL come back as strings. */
const money = (value: unknown) => Math.round(Number(value ?? 0) * 100) / 100;
const count = (value: unknown) => Number(value ?? 0);

/** YYYY-MM-DD of a DATE column, whatever the driver gives (Date or string). */
export function dayOf(value: unknown): string {
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
}

/** Every day of the period, in order, from `from` (UTC midnight). */
export function daysOf(from: Date, days: number): string[] {
  return Array.from({ length: days }, (_, i) =>
    new Date(from.getTime() + i * DAY).toISOString().slice(0, 10),
  );
}

/**
 * Dashboards of the back office: an admin sees every association (#92), a
 * manager only theirs (#84, BR12). Computed by the database (GROUP BY), so
 * the cost does not grow with the number of orders sent to the browser.
 */
@Injectable()
export class StatsService {
  constructor(private readonly db: DataSource) {}

  async compute(
    actor: Actor,
    days: number,
    now = new Date(),
  ): Promise<StatsResponse> {
    const association = this.scopeOf(actor);
    const today = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );
    const from = new Date(today - (days - 1) * DAY);

    /** Orders of the period, in the scope of the actor. */
    const orders = (): SelectQueryBuilder<Order> => {
      const qb = this.db
        .getRepository(Order)
        .createQueryBuilder('o')
        .where('o.createdAt >= :from', { from });
      return association === null
        ? qb
        : qb.andWhere('o.associationId = :association', { association });
    };
    const kept = () =>
      orders().andWhere('o.status <> :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      });

    const [statusRows, totals, dailyRows, topRows, lowStock, associations] =
      await Promise.all([
        orders()
          .select('o.status', 'status')
          .addSelect('COUNT(*)', 'n')
          .groupBy('o.status')
          .getRawMany<{ status: OrderStatus; n: string }>(),
        kept()
          .select('COUNT(*)', 'orders')
          .addSelect('COALESCE(SUM(o.totalAmount), 0)', 'revenue')
          .addSelect('COUNT(DISTINCT o.userId)', 'customers')
          .getRawOne<{ orders: string; revenue: string; customers: string }>(),
        kept()
          .select('DATE(o.createdAt)', 'day')
          .addSelect('COUNT(*)', 'orders')
          .addSelect('SUM(o.totalAmount)', 'revenue')
          .groupBy('day')
          .getRawMany<{ day: unknown; orders: string; revenue: string }>(),
        kept()
          .innerJoin(OrderItem, 'i', 'i.orderId = o.id')
          .innerJoin(Product, 'p', 'p.id = i.productId')
          .select('p.id', 'productId')
          .addSelect('p.name', 'name')
          .addSelect('SUM(i.quantity)', 'quantity')
          .addSelect('SUM(i.quantity * i.unitPrice)', 'revenue')
          .groupBy('p.id')
          .addGroupBy('p.name')
          .orderBy('quantity', 'DESC')
          .addOrderBy('revenue', 'DESC')
          .limit(5)
          .getRawMany<{
            productId: number;
            name: string;
            quantity: string;
            revenue: string;
          }>(),
        this.lowStock(association),
        association === null ? this.byAssociation(from) : undefined,
      ]);

    const byStatus = Object.fromEntries(
      Object.values(OrderStatus).map((status) => [status, 0]),
    ) as Record<OrderStatus, number>;
    for (const row of statusRows) byStatus[row.status] = count(row.n);

    const perDay = new Map(dailyRows.map((row) => [dayOf(row.day), row]));
    const daily: DailyStats[] = daysOf(from, days).map((date) => ({
      date,
      orders: count(perDay.get(date)?.orders),
      revenue: money(perDay.get(date)?.revenue),
    }));

    const revenue = money(totals?.revenue);
    const keptOrders = count(totals?.orders);
    const topProducts: TopProduct[] = topRows.map((row) => ({
      productId: Number(row.productId),
      name: row.name,
      quantity: count(row.quantity),
      revenue: money(row.revenue),
    }));

    return {
      period: { days, from: daily[0].date, to: daily[daily.length - 1].date },
      revenue,
      orders: keptOrders,
      averageBasket: keptOrders ? money(revenue / keptOrders) : 0,
      customers: count(totals?.customers),
      byStatus,
      daily,
      topProducts,
      lowStock,
      ...(associations ? { associations } : {}),
    };
  }

  /** null: every association (admin); otherwise the manager's own (BR12). */
  private scopeOf(actor: Actor): number | null {
    if (actor.role === UserRole.ADMIN) return null;
    if (actor.role !== UserRole.MANAGER || actor.associationId === null) {
      throw new ForbiddenException('You do not manage any association');
    }
    return actor.associationId;
  }

  private async lowStock(association: number | null): Promise<number> {
    const qb = this.db
      .getRepository(Product)
      .createQueryBuilder('p')
      .where('p.isActive = :active', { active: true })
      .andWhere('p.stock <= :low', { low: LOW_STOCK });
    if (association !== null) {
      qb.andWhere('p.associationId = :association', { association });
    }
    return qb.getCount();
  }

  /** #92: every association with its orders of the period, the best first. */
  private async byAssociation(from: Date): Promise<AssociationStats[]> {
    const rows = await this.db
      .getRepository(Association)
      .createQueryBuilder('a')
      .leftJoin(
        Order,
        'o',
        'o.associationId = a.id AND o.createdAt >= :from AND o.status <> :cancelled',
        { from, cancelled: OrderStatus.CANCELLED },
      )
      .select('a.id', 'id')
      .addSelect('a.name', 'name')
      .addSelect('a.slug', 'slug')
      .addSelect('COUNT(o.id)', 'orders')
      .addSelect('COALESCE(SUM(o.totalAmount), 0)', 'revenue')
      .groupBy('a.id')
      .addGroupBy('a.name')
      .addGroupBy('a.slug')
      .orderBy('revenue', 'DESC')
      .addOrderBy('a.name', 'ASC')
      .getRawMany<{
        id: number;
        name: string;
        slug: string;
        orders: string;
        revenue: string;
      }>();
    return rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      slug: row.slug,
      orders: count(row.orders),
      revenue: money(row.revenue),
    }));
  }
}
