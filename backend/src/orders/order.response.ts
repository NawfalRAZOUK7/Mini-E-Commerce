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
