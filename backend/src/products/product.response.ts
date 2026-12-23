import {
  type AssociationSummary,
  toAssociationSummary,
} from '../associations/association.response';
import {
  type CategorySummary,
  toCategorySummary,
} from '../categories/category.response';
import type { Product } from './product.entity';

/** A size or colour the customer can choose (#118). */
export interface PublicVariant {
  id: number;
  label: string;
  priceDelta: number;
  stock: number;
}

/** What the public catalog shows about a product (no internal flags or timestamps). */
export interface PublicProduct {
  id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  association: AssociationSummary;
  /** #122: null for a product without a category. */
  category: CategorySummary | null;
  /** Active variants, in the order they were added; empty for most products. */
  variants: PublicVariant[];
}

export function toPublicProduct(product: Product): PublicProduct {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price: product.price,
    stock: product.stock,
    imageUrl: product.imageUrl,
    association: toAssociationSummary(product.association),
    category: product.category ? toCategorySummary(product.category) : null,
    variants: (product.variants ?? [])
      .filter((v) => v.isActive)
      .sort((a, b) => a.id - b.id)
      .map((v) => ({
        id: v.id,
        label: v.label,
        priceDelta: v.priceDelta,
        stock: v.stock,
      })),
  };
}
