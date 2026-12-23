import { Module } from '@nestjs/common';
import { MailService } from './mail.service';

/** #112: emails of the shop (Mailpit in development and in the CI). */
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
