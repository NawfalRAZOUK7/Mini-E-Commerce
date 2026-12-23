import type { Category } from './category.entity';

/** Short form, embedded in each product (#122). */
export interface CategorySummary {
  id: number;
  name: string;
  slug: string;
}

/** In the list of categories, with the number of products on sale. */
export interface ListedCategory extends CategorySummary {
  productCount: number;
}

export function toCategorySummary(category: Category): CategorySummary {
  return { id: category.id, name: category.name, slug: category.slug };
}
