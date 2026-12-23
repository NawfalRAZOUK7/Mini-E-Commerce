import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { CategoriesService } from './categories.service';
import { type ListedCategory, toCategorySummary } from './category.response';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  /**
   * GET /api/categories -> 200 every category, in the order of the catalog
   * filters, with its number of products on sale (#122)
   */
  @Public()
  @Get()
  async findAll(): Promise<ListedCategory[]> {
    const [categories, counts] = await Promise.all([
      this.categories.findAll(),
      this.categories.countProductsOnSale(),
    ]);
    return categories.map((category) => ({
      ...toCategorySummary(category),
      productCount: counts.get(category.id) ?? 0,
    }));
  }
}
