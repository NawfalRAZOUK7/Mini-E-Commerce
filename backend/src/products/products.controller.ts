import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import type { Product } from './product.entity';
import { type PublicProduct, toPublicProduct } from './product.response';
import { ProductsService } from './products.service';

/**
 * @Public() is set on each read route, NOT on the controller: the admin routes
 * added to this controller later must stay protected (D9).
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** GET /api/products[?association=slug] -> 200 active products (of one association) */
  @Public()
  @Get()
  async findAll(
    @Query('association') association?: string,
  ): Promise<PublicProduct[]> {
    const products = await this.products.findActive(association || undefined);
    return products.map(toPublicProduct);
  }

  /** GET /api/products/:id -> 200 product | 400 id is not a number | 404 unknown or inactive */
  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<PublicProduct> {
    return toPublicProduct(await this.products.findActiveById(id));
  }

  /** POST /api/products -> 201 product | 400 invalid body | 401 no token | 403 not admin */
  @Roles(UserRole.ADMIN)
  @Post()
  create(@Body() dto: CreateProductDto): Promise<Product> {
    return this.products.create(dto);
  }

  /** PATCH /api/products/:id -> 200 product | 400 | 401 | 403 | 404 unknown product */
  @Roles(UserRole.ADMIN)
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ): Promise<Product> {
    return this.products.update(id, dto);
  }

  /** DELETE /api/products/:id -> 204 deactivated (soft delete, BR6) | 401 | 403 | 404 */
  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.products.deactivate(id);
  }
}
