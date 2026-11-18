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
  items: OrderItemResponse[];
}

/** Requires order.items[].product to be loaded (for the product name). */
export function toOrderResponse(order: Order): OrderResponse {
  return {
    id: order.id,
    status: order.status,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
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

/** Requires order.user and order.items[].product to be loaded. */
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
