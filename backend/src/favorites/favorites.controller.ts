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
import {
  type PublicProduct,
  toPublicProduct,
} from '../products/product.response';
import { UserRole } from '../users/user.entity';
import { FavoritesService } from './favorites.service';

/** #88: a customer's favorites. Only customers order, so only they keep favorites. */
@Roles(UserRole.CUSTOMER)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  /** GET /api/favorites -> 200 my favorites still on sale, the last added first | 401 | 403 */
  @Get()
  async list(@CurrentUser() user: JwtPayload): Promise<PublicProduct[]> {
    return (await this.favorites.list(user.sub)).map(toPublicProduct);
  }

  /** PUT /api/favorites/:productId -> 204 (also when already there) | 401 | 403 | 404 */
  @Put(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentUser() user: JwtPayload,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<void> {
    return this.favorites.add(user.sub, productId);
  }

  /** DELETE /api/favorites/:productId -> 204 (also when it was not there) | 401 | 403 */
  @Delete(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<void> {
    return this.favorites.remove(user.sub, productId);
  }
}
