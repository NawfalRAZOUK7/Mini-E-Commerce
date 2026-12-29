import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/product.entity';
import { ProductsService } from '../products/products.service';
import { Favorite } from './favorite.entity';

/** #88: the favorites of a customer. */
@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite)
    private readonly favorites: Repository<Favorite>,
    private readonly products: ProductsService,
  ) {}

  /**
   * My favorites, the last added first. Only what the catalog still shows:
   * a product removed from sale, or of an inactive association, is left out
   * (the favorite stays, and comes back with the product).
   */
  async list(userId: number): Promise<Product[]> {
    const rows = await this.favorites.find({
      where: {
        userId,
        product: { isActive: true, association: { isActive: true } },
      },
      relations: {
        product: { association: true, category: true, variants: true },
      },
      order: { createdAt: 'DESC', productId: 'DESC' },
    });
    return rows.map((row) => row.product);
  }

  /** Adds a product on sale; adding it twice changes nothing. 404 unknown or removed. */
  async add(userId: number, productId: number): Promise<void> {
    await this.products.findActiveById(productId);
    await this.favorites
      .createQueryBuilder()
      .insert()
      .values({ userId, productId })
      .orIgnore()
      .execute();
  }

  /** Removing a product that is not a favorite changes nothing. */
  async remove(userId: number, productId: number): Promise<void> {
    await this.favorites.delete({ userId, productId });
  }
}
