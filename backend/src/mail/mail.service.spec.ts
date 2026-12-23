import type { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const mail = {
  to: 'alice@example.com',
  subject: 'Ta commande n° 42 est prête',
  text: 'Bonjour',
  html: '<p>Bonjour</p>',
};

function serviceWith(env: Record<string, string>): MailService {
  const config = { get: (key: string) => env[key] } as ConfigService;
  return new MailService(config);
}

describe('MailService (#112)', () => {
  let sendMail: jest.Mock;

  beforeEach(() => {
    sendMail = jest.fn().mockResolvedValue({ messageId: '1' });
    jest
      .mocked(createTransport)
      .mockReset()
      .mockReturnValue({ sendMail } as never);
  });

  it('sends through the SMTP server of MAIL_HOST (Mailpit)', async () => {
    const service = serviceWith({ MAIL_HOST: 'mailpit', MAIL_PORT: '1025' });

    await expect(service.send(mail)).resolves.toBe(true);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'mailpit', port: 1025, secure: false }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'alice@example.com',
        from: expect.any(String) as string,
      }),
    );
  });

  it('never throws when the server refuses or cannot be reached', async () => {
    sendMail.mockRejectedValue(new Error('connect ECONNREFUSED'));
    const service = serviceWith({ MAIL_HOST: 'mailpit' });

    await expect(service.send(mail)).resolves.toBe(false);
  });

  it('only logs the email without MAIL_HOST', async () => {
    const service = serviceWith({});

    await expect(service.send(mail)).resolves.toBe(false);
    expect(createTransport).not.toHaveBeenCalled();
  });
});
