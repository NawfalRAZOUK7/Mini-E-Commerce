import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { type PublicProduct, toPublicProduct } from './product.response';
import { ProductsService } from './products.service';

/**
 * @Public() is set on each read route, NOT on the controller: the admin routes
 * added to this controller later must stay protected (D9).
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** GET /api/products -> 200 active products */
  @Public()
  @Get()
  async findAll(): Promise<PublicProduct[]> {
    const products = await this.products.findActive();
    return products.map(toPublicProduct);
  }

  /** GET /api/products/:id -> 200 product | 400 id is not a number | 404 unknown or inactive */
  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<PublicProduct> {
    return toPublicProduct(await this.products.findActiveById(id));
  }
}
