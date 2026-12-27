import {
  BadRequestException,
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
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import type { Response } from 'express';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { StockAlertsService } from '../stock-alerts/stock-alerts.service';
import { UsersService } from '../users/users.service';
import { CatalogQueryDto } from './dto/catalog-query.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto';
import type { ProductVariant } from './product-variant.entity';
import { UpdateProductDto } from './dto/update-product.dto';
import { MAX_IMAGE_BYTES } from './product-image';
import type { Product } from './product.entity';
import { type PublicProduct, toPublicProduct } from './product.response';
import { ProductsService } from './products.service';

/**
 * @Public() is set on each read route, NOT on the controller: the admin routes
 * added to this controller later must stay protected (D9).
 */
@Controller('products')
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly users: UsersService,
    private readonly stockAlerts: StockAlertsService,
  ) {}

  /**
   * GET /api/products?q=&association=&category=&sort=&page=&limit= -> 200 one page of
   * active products | 400 invalid parameter (#86). The body stays a plain
   * array; the number of matching products is in the X-Total-Count header.
   */
  @Public()
  @Get()
  async findAll(
    @Query() query: CatalogQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<PublicProduct[]> {
    const [products, total] = await this.products.findCatalog(query);
    response.setHeader('X-Total-Count', String(total));
    return products.map(toPublicProduct);
  }

  /**
   * GET /api/products/manage -> 200 every product I can manage, active or not
   * (admin: all; manager: their association) | 401 | 403 customer.
   * Declared before ":id", otherwise "manage" would be read as an id.
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get('manage')
  async findManageable(@CurrentUser() user: JwtPayload): Promise<Product[]> {
    return this.products.findManageable(await this.users.findActor(user.sub));
  }

  /** GET /api/products/:id -> 200 product | 400 id is not a number | 404 unknown or inactive */
  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<PublicProduct> {
    return toPublicProduct(await this.products.findActiveById(id));
  }

  /**
   * POST /api/products -> 201 product | 400 invalid body | 401 no token
   * 403 customer, or a manager naming another association (BR12)
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post()
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateProductDto,
  ): Promise<Product> {
    return this.products.create(dto, await this.users.findActor(user.sub));
  }

  /** PATCH /api/products/:id -> 200 product | 400 | 401 | 403 not my association | 404 unknown product */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(':id')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ): Promise<Product> {
    const product = await this.products.update(
      id,
      dto,
      await this.users.findActor(user.sub),
    );
    // #125: the stock may be back (or the product back on sale)
    void this.stockAlerts.notifyBackInStock([id]);
    return product;
  }

  /**
   * POST /api/products/:id/image (multipart, field "image") -> 201 product with its new imageUrl
   * 400 no file or not a JPEG/PNG/WebP | 403 not my association | 404 | 413 over 2 MB (#82)
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post(':id/image')
  // #93: shows a file picker in the API documentation
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'JPEG, PNG or WebP, 2 MB max',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  async uploadImage(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<Product> {
    if (!file) {
      throw new BadRequestException('Send the image in the "image" field');
    }
    return this.products.setImage(
      id,
      file.buffer,
      await this.users.findActor(user.sub),
    );
  }

  /** DELETE /api/products/:id -> 204 deactivated (soft delete, BR6) | 401 | 403 not my association | 404 */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.products.deactivate(id, await this.users.findActor(user.sub));
  }

  /**
   * POST /api/products/:id/variants -> 201 every variant of the product (#118)
   * | 400 | 403 another association | 404 | 409 label already used
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post(':id/variants')
  async addVariant(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateVariantDto,
  ): Promise<ProductVariant[]> {
    const variants = await this.products.addVariant(
      id,
      dto,
      await this.users.findActor(user.sub),
    );
    void this.stockAlerts.notifyBackInStock([id]); // #125
    return variants;
  }

  /**
   * PATCH /api/products/:id/variants/:variantId -> 200 every variant (#118)
   * | 400 | 403 another association | 404 | 409 label already used
   */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(':id/variants/:variantId')
  async updateVariant(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Param('variantId', ParseIntPipe) variantId: number,
    @Body() dto: UpdateVariantDto,
  ): Promise<ProductVariant[]> {
    const variants = await this.products.updateVariant(
      id,
      variantId,
      dto,
      await this.users.findActor(user.sub),
    );
    void this.stockAlerts.notifyBackInStock([id]); // #125
    return variants;
  }
}
