import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Patch,
} from '@nestjs/common';
import type { JwtPayload, PublicUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { type AccountExport, AccountService } from './account.service';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

/** The logged-in user's own account (#87, #124). Every route needs a token. */
@Controller('account')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  /** PATCH /api/account { firstName?, lastName? } -> 200 the user | 400 invalid name | 401 */
  @Patch()
  updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateProfileDto,
  ): Promise<PublicUser> {
    return this.account.updateProfile(user.sub, dto);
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
