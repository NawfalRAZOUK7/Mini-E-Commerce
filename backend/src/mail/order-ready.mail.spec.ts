import type { AdminOrderResponse } from '../orders/order.response';
import { OrderStatus } from '../orders/order.entity';
import { escapeHtml, orderReadyMail } from './order-ready.mail';

const order = {
  id: 42,
  status: OrderStatus.READY,
  totalAmount: 37,
  association: {
    id: 1,
    name: 'BDE <Sciences>',
    slug: 'bde-sciences',
    initials: 'BDE',
    pickupLocation: 'Local du BDE',
  },
  items: [
    {
      productId: 3,
      variantId: 12,
      variantLabel: 'XL',
      name: 'Sweat BDE',
      quantity: 1,
      unitPrice: 37,
    },
  ],
  customer: {
    id: 7,
    email: 'alice@example.com',
    firstName: 'Alice',
    lastName: 'Martin',
  },
} as AdminOrderResponse;

describe('orderReadyMail (#112)', () => {
  it('tells the customer where to collect, with the pickup code and the items', () => {
    const mail = orderReadyMail(order, 'K7M2QX');

    expect(mail.to).toBe('alice@example.com');
    expect(mail.subject).toBe('Ta commande n° 42 est prête');
    expect(mail.text).toContain('Bonjour Alice,');
    expect(mail.text).toContain('Retrait : Local du BDE.');
    expect(mail.text).toContain('Code de retrait : K7M 2QX');
    expect(mail.text).toContain('1 × Sweat BDE (XL)');
    expect(mail.text).toContain('Total : 37,00 €');
  });

  it('keeps the text of the database as text in the HTML', () => {
    const { html } = orderReadyMail(order, null);

    expect(html).toContain('BDE &lt;Sciences&gt;');
    expect(html).not.toContain('<Sciences>');
    expect(html).not.toContain('Code de retrait');
  });

  it('escapes every special character', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });
});
