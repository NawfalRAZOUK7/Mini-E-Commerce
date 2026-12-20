import {
  type AssociationSummary,
  toAssociationSummary,
} from '../associations/association.response';
import type { Product } from './product.entity';

/** What the public catalog shows about a product (no internal flags or timestamps). */
export interface PublicProduct {
  id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  association: AssociationSummary;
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
  };
}
