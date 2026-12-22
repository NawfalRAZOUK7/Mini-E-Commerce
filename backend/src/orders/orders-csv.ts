import type { OrderStatus } from './order.entity';
import { type AdminOrderResponse, itemTitle } from './order.response';

const STATUS: Record<OrderStatus, string> = {
  CONFIRMED: 'Confirmée',
  READY: 'Prête',
  PICKED_UP: 'Retirée',
  CANCELLED: 'Annulée',
};

const HEADER = [
  'Commande',
  'Date',
  'Client',
  'Email',
  'Association',
  'Articles',
  'Total (EUR)',
  'Statut',
  'Paiement',
];

/**
 * One CSV cell. A value starting with = + - @ is read as a formula by spreadsheets
 * (CSV injection): it is prefixed with a quote. Quotes are doubled.
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const date = (value: Date | string) =>
  new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));

/** 12.5 -> "12,50": a number French spreadsheets read as such. */
const amount = (value: number) =>
  (Math.round(value * 100) / 100).toFixed(2).replace('.', ',');

/**
 * #83: the orders as a CSV file for a spreadsheet, French style: ";" separator,
 * decimal comma, UTF-8 with a BOM so that Excel shows the accents.
 */
export function toOrdersCsv(orders: AdminOrderResponse[]): string {
  const rows = orders.map((order) => [
    String(order.id),
    date(order.createdAt),
    `${order.customer.firstName} ${order.customer.lastName}`,
    order.customer.email,
    order.association.name,
    order.items
      .map((item) => `${item.quantity} x ${itemTitle(item)}`)
      .join(', '),
    amount(order.totalAmount),
    STATUS[order.status],
    order.payment
      ? `${order.payment.status === 'REFUNDED' ? 'Remboursé' : 'Payé'} ${order.payment.reference}`
      : '',
  ]);
  const lines = [HEADER, ...rows].map((row) => row.map(csvCell).join(';'));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
