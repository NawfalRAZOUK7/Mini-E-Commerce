import type { Association } from './association.entity';

/** Short form, embedded in each product of the catalog. */
export interface AssociationSummary {
  id: number;
  name: string;
  slug: string;
  initials: string;
}

/** Public page of an association. */
export interface PublicAssociation extends AssociationSummary {
  description: string | null;
  pickupLocation: string | null;
}

export function toAssociationSummary(
  association: Association,
): AssociationSummary {
  return {
    id: association.id,
    name: association.name,
    slug: association.slug,
    initials: association.initials,
  };
}

export function toPublicAssociation(
  association: Association,
): PublicAssociation {
  return {
    ...toAssociationSummary(association),
    description: association.description,
    pickupLocation: association.pickupLocation,
  };
}
