import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [
    UsersModule,
    // #113: the link of a forgotten password
    MailModule,
    JwtModule.registerAsync({
      // Exported to the whole app: the JWT guard (next step) verifies tokens everywhere
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          // Token lifetime in seconds (default: 1 hour)
          expiresIn: Number(config.get<string>('JWT_EXPIRES_IN') ?? 3600),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Global guards, run in this order on every route:
    // 1. JwtAuthGuard: who are you? (401) - opt out with @Public()
    // 2. RolesGuard:   are you allowed? (403) - only on routes with @Roles()
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  // #87: the account changes the password and gives a new token
  exports: [AuthService],
})
export class AuthModule {}
