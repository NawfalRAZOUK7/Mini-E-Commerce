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

/** #121: in the list of associations, with the number of products on sale. */
export interface ListedAssociation extends PublicAssociation {
  productCount: number;
}

/** Back office: also says whether the association is active. */
export interface AdminAssociation extends PublicAssociation {
  isActive: boolean;
}

export function toAdminAssociation(association: Association): AdminAssociation {
  return {
    ...toPublicAssociation(association),
    isActive: association.isActive,
  };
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
