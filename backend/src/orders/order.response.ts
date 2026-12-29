import {
  type AssociationSummary,
  toAssociationSummary,
} from '../associations/association.response';
import type { PaymentStatus } from '../payments/payment.entity';
import { eventOf, type ProductEvent } from '../products/product.response';
import { type Order, OrderStatus } from './order.entity';

export interface OrderItemResponse {
  productId: number;
  /** #118: the size or colour bought, null for a product without variants. */
  variantId: number | null;
  variantLabel: string | null;
  name: string;
  quantity: number;
  unitPrice: number;
  /** #123: the event of a ticket, null for an item. */
  event: ProductEvent | null;
}

/** "T-shirt BDE (M)": the name of a line, with its size or colour if any. */
export function itemTitle(
  item: Pick<OrderItemResponse, 'name' | 'variantLabel'>,
): string {
  return item.variantLabel ? `${item.name} (${item.variantLabel})` : item.name;
}

export interface OrderResponse {
  id: number;
  status: OrderStatus;
  totalAmount: number;
  createdAt: Date;
  /** Dates of the next steps, null until they happen (BR14). */
  readyAt: Date | null;
  pickedUpAt: Date | null;
  cancelledAt: Date | null;
  /** The association that prepares the order (and where it is collected). */
  association: AssociationSummary & { pickupLocation: string | null };
  items: OrderItemResponse[];
  /** #119: only while the order is READY, and only for its customer (null for the staff). */
  pickupCode: string | null;
  /** BR15: null for the orders placed before payments existed. */
  payment: {
    reference: string;
    brand: string;
    status: PaymentStatus;
    refundedAt: Date | null;
  } | null;
}

/** Requires order.association, order.items[].product and order.payments to be loaded. */
export function toOrderResponse(order: Order): OrderResponse {
  const payment = order.payments?.[0];
  return {
    id: order.id,
    status: order.status,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
    readyAt: order.readyAt ?? null,
    pickupCode:
      order.status === OrderStatus.READY ? (order.pickupCode ?? null) : null,
    pickedUpAt: order.pickedUpAt ?? null,
    cancelledAt: order.cancelledAt ?? null,
    association: {
      ...toAssociationSummary(order.association),
      pickupLocation: order.association.pickupLocation,
    },
    items: order.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      variantLabel: item.variantLabel ?? null,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      event: eventOf(item.product),
    })),
    payment: payment
      ? {
          reference: payment.reference,
          brand: payment.brand,
          status: payment.status,
          refundedAt: payment.refundedAt ?? null,
        }
      : null,
  };
}

/** US26: in the admin list, each order also shows who placed it. */
export interface AdminOrderResponse extends OrderResponse {
  customer: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
  };
}

/** Requires order.user, order.association and order.items[].product to be loaded. */
export function toAdminOrderResponse(order: Order): AdminOrderResponse {
  return {
    ...toOrderResponse(order),
    // The staff must get the code from the customer, never from the back office
    pickupCode: null,
    customer: {
      id: order.user.id,
      email: order.user.email,
      firstName: order.user.firstName,
      lastName: order.user.lastName,
    },
  };
}
