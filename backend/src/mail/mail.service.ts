import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { mailsFailed, mailsSent } from '../monitoring/metrics';
import type { Mail } from './order-ready.mail';

/**
 * #112: sends the emails of the shop through SMTP. In Docker and the CI the
 * server is Mailpit: every email is caught and shown on http://localhost:8025,
 * none reaches a real inbox. Without MAIL_HOST, emails are only logged.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('MAIL_HOST');
    this.from =
      config.get<string>('MAIL_FROM') ??
      'Mini E-Commerce <no-reply@mini-ecommerce.local>';
    this.transporter = host
      ? createTransport({
          host,
          port: Number(config.get<string>('MAIL_PORT') ?? 1025),
          secure: false,
          // A slow mail server must not hold the request for long
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 10000,
        })
      : null;
  }

  /** Never throws: an email that cannot be sent is logged and counted, nothing more. */
  async send(mail: Mail): Promise<boolean> {
    if (!this.transporter) {
      this.logger.log(`Email not sent (no MAIL_HOST): "${mail.subject}"`);
      return false;
    }
    try {
      await this.transporter.sendMail({ from: this.from, ...mail });
      mailsSent.inc();
      return true;
    } catch (error) {
      mailsFailed.inc();
      this.logger.warn(
        `Email "${mail.subject}" not sent: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }
}
