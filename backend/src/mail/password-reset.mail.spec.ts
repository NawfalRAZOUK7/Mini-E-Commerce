import { passwordResetMail } from './password-reset.mail';

describe('passwordResetMail (#113)', () => {
  const link = 'http://localhost:8081/reset-password#token=abc-123';

  it('gives the link and how long it works, in text and in HTML', () => {
    const mail = passwordResetMail(
      { email: 'alice@example.com', firstName: 'Alice' },
      link,
      30,
    );

    expect(mail.to).toBe('alice@example.com');
    expect(mail.subject).toBe('Choisis un nouveau mot de passe');
    expect(mail.text).toContain(link);
    expect(mail.text).toContain('valable 30 minutes');
    expect(mail.html).toContain(`href="${link}"`);
  });

  it('keeps a name from the database as text', () => {
    const mail = passwordResetMail(
      { email: 'x@example.com', firstName: '<b>Eve</b>' },
      link,
      30,
    );

    expect(mail.html).toContain('&lt;b&gt;Eve&lt;/b&gt;');
    expect(mail.html).not.toContain('<b>Eve</b>');
  });
});
