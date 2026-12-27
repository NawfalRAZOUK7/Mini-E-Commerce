import { OrderStatus } from './order.entity';
import type { AdminOrderResponse } from './order.response';
import { csvCell, toOrdersCsv } from './orders-csv';
import { PaymentStatus } from '../payments/payment.entity';

const order: AdminOrderResponse = {
  id: 42,
  status: OrderStatus.READY,
  totalAmount: 73,
  createdAt: new Date('2026-12-18T13:32:00Z'),
  readyAt: null,
  pickedUpAt: null,
  cancelledAt: null,
  pickupCode: null,
  association: {
    id: 1,
    name: 'BDE Sciences',
    slug: 'bde-sciences',
    initials: 'BDE',
    pickupLocation: null,
  },
  items: [
    {
      productId: 1,
      variantId: null,
      variantLabel: null,
      event: null,
      name: 'Sweat; "BDE"',
      quantity: 2,
      unitPrice: 32.5,
    },
    {
      productId: 3,
      variantId: null,
      variantLabel: null,
      event: null,
      name: 'Mug UPPA',
      quantity: 1,
      unitPrice: 8,
    },
  ],
  payment: {
    reference: 'pay_abc',
    brand: 'visa',
    status: PaymentStatus.PAID,
    refundedAt: null,
  },
  customer: {
    id: 5,
    email: 'alice@example.com',
    firstName: 'Alice',
    lastName: '=HYPERLINK("x")',
  },
};

describe('orders CSV (#83)', () => {
  it('quotes the cells that contain a separator or a quote', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it('neutralises the values a spreadsheet would run as a formula', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('writes a header and one line per order, French style', () => {
    const csv = toOrdersCsv([order]);
    const [header, line] = csv.replace('\uFEFF', '').split('\r\n');

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(header).toBe(
      'Commande;Date;Client;Email;Association;Articles;Total (EUR);Statut;Paiement',
    );
    expect(line).toBe(
      '42;18/12/2026 14:32;"Alice =HYPERLINK(""x"")";alice@example.com;BDE Sciences;' +
        '"2 x Sweat; ""BDE"", 1 x Mug UPPA";73,00;Prête;Payé pay_abc',
    );
  });
});
