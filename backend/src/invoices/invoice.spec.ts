import type { AdminOrderResponse } from '../orders/order.response';
import { OrderStatus } from '../orders/order.entity';
import { PaymentStatus } from '../payments/payment.entity';
import { buildInvoice, euros, invoiceNumber } from './invoice';
import { PdfDocument, textWidth, toWinAnsi } from './pdf-document';

const order: AdminOrderResponse = {
  id: 42,
  status: OrderStatus.CONFIRMED,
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
    pickupLocation: 'Local du BDE',
  },
  items: [
    {
      productId: 1,
      variantId: null,
      variantLabel: null,
      event: null,
      name: 'Sweat à capuche (BDE)',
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
    reference: 'pay_0123456789abcdef',
    brand: 'visa',
    status: PaymentStatus.PAID,
    refundedAt: null,
  },
  customer: {
    id: 5,
    email: 'alice@etud.univ-pau.fr',
    firstName: 'Alice',
    lastName: 'Martin',
  },
};

describe('PDF document', () => {
  it('maps the euro sign and the apostrophe to WinAnsi', () => {
    expect(toWinAnsi('8 € l’unité')).toBe('8 \x80 l\x92unité');
    expect(toWinAnsi('漢')).toBe('?');
  });

  it('measures digits for the right alignment', () => {
    expect(textWidth('10', 10, 'regular')).toBeCloseTo(11.12);
  });

  it('writes a valid file: header, exact cross-reference offsets, trailer', () => {
    const file = new PdfDocument('Test').text(10, 10, 'a (b) \\ c').toBuffer();
    const text = file.toString('latin1');

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.endsWith('%%EOF\n')).toBe(true);
    expect(text).toContain('(a \\(b\\) \\\\ c) Tj');

    const startxref = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) =>
      Number(m[1]),
    );
    expect(offsets).toHaveLength(7);
    offsets.forEach((offset, index) => {
      expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true);
    });
  });
});

describe('invoice', () => {
  it('formats euros with a comma, in cents', () => {
    expect(euros(32.5)).toBe('32,50 €');
    expect(euros(0.1 + 0.2)).toBe('0,30 €');
  });

  it('numbers the invoice after its order', () => {
    expect(invoiceNumber(order)).toBe('FAC-2026-000042');
  });

  it('lists the seller, the buyer, the lines, the total and the payment', () => {
    const text = buildInvoice(order).toString('latin1');

    for (const expected of [
      'FAC-2026-000042',
      'BDE Sciences',
      'Alice Martin',
      'alice@etud.univ-pau.fr',
      'Sweat à capuche \\(BDE\\)',
      '65,00 €',
      '73,00 €',
      'Payée par carte Visa \\(réf. pay_0123456789abcdef\\).',
    ]) {
      expect(text).toContain(toWinAnsi(expected));
    }
  });

  it('says when the order was refunded', () => {
    const text = buildInvoice({
      ...order,
      status: OrderStatus.CANCELLED,
      payment: {
        ...order.payment!,
        status: PaymentStatus.REFUNDED,
        refundedAt: new Date('2026-12-20T10:00:00Z'),
      },
    }).toString('latin1');

    expect(text).toContain('Annul');
    expect(text).toContain('rembours');
    expect(text).toContain('20/12/2026');
  });
});
