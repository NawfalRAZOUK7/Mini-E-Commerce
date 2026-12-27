import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from '../auth/auth.service';
import type { AuthResponse, JwtPayload, PublicUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { type AccountExport, AccountService } from './account.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

/** The logged-in user's own account (#87, #124). Every route needs a token. */
@Controller('account')
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly auth: AuthService,
  ) {}

  /** PATCH /api/account { firstName?, lastName? } -> 200 the user | 400 invalid name | 401 */
  @Patch()
  updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateProfileDto,
  ): Promise<PublicUser> {
    return this.account.updateProfile(user.sub, dto);
  }

  /**
   * POST /api/account/password { currentPassword, newPassword }
   * -> 200 { accessToken, user }: the other sessions end, this one goes on with
   * the new token | 400 wrong current password, new one too short or the same
   * | 401 | 429 too many attempts (#94: guessing the current password)
   */
  @UseGuards(ThrottlerGuard)
  @Post('password')
  @HttpCode(HttpStatus.OK)
  changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangePasswordDto,
  ): Promise<AuthResponse> {
    return this.auth.changePassword(
      user.sub,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  /** GET /api/account/export -> 200 JSON file of my data | 401 */
  @Get('export')
  @Header('Content-Disposition', 'attachment; filename="mes-donnees.json"')
  export(@CurrentUser() user: JwtPayload): Promise<AccountExport> {
    return this.account.export(user.sub);
  }

  /**
   * DELETE /api/account { password } -> 204 account anonymised
   * | 400 wrong password | 401 | 403 staff account | 409 order in progress
   */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentUser() user: JwtPayload,
    @Body() dto: DeleteAccountDto,
  ): Promise<void> {
    return this.account.delete(user.sub, dto.password);
  }
}
