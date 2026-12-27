import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { StockAlertsService } from './stock-alerts.service';

/** #125: "tell me when it is back", for the customers. */
@Roles(UserRole.CUSTOMER)
@Controller('stock-alerts')
export class StockAlertsController {
  constructor(private readonly alerts: StockAlertsService) {}

  /** GET /api/stock-alerts -> 200 ids of the products I wait for | 401 | 403 */
  @Get()
  mine(@CurrentUser() user: JwtPayload): Promise<number[]> {
    return this.alerts.mine(user.sub);
  }

  /**
   * PUT /api/stock-alerts/:productId -> 204 an email when it is back (once)
   * | 401 | 403 | 404 not on sale | 409 still in stock
   */
  @Put(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentUser() user: JwtPayload,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<void> {
    return this.alerts.add(user.sub, productId);
  }

  /** DELETE /api/stock-alerts/:productId -> 204 (also when there was none) | 401 | 403 */
  @Delete(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<void> {
    return this.alerts.remove(user.sub, productId);
  }
}
