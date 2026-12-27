import { backInStockMail } from './back-in-stock.mail';

describe('backInStockMail (#125)', () => {
  it('names the product and links to it, the name of the customer kept as text', () => {
    const mail = backInStockMail(
      { email: 'lea@example.com', firstName: '<b>Léa</b>' },
      { name: 'Mug UPPA', associationName: 'BDE Sciences' },
      'http://localhost:8081/products/3',
    );

    expect(mail.to).toBe('lea@example.com');
    expect(mail.subject).toBe('De retour : Mug UPPA');
    expect(mail.text).toContain('http://localhost:8081/products/3');
    expect(mail.html).toContain('href="http://localhost:8081/products/3"');
    expect(mail.html).toContain('&lt;b&gt;Léa&lt;/b&gt;');
  });
});
