import {
  type AssociationSummary,
  toAssociationSummary,
} from '../associations/association.response';
import type { Order, OrderStatus } from './order.entity';

export interface OrderItemResponse {
  productId: number;
  name: string;
  quantity: number;
  unitPrice: number;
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
}

/** Requires order.association and order.items[].product to be loaded. */
export function toOrderResponse(order: Order): OrderResponse {
  return {
    id: order.id,
    status: order.status,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
    readyAt: order.readyAt ?? null,
    pickedUpAt: order.pickedUpAt ?? null,
    cancelledAt: order.cancelledAt ?? null,
    association: {
      ...toAssociationSummary(order.association),
      pickupLocation: order.association.pickupLocation,
    },
    items: order.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  };
}

/** US9: in the admin list, each order also shows who placed it. */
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
    customer: {
      id: order.user.id,
      email: order.user.email,
      firstName: order.user.firstName,
      lastName: order.user.lastName,
    },
  };
}
