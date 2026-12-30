import { api, requestFile, upload } from './http'
import type {
  AdminAssociation,
  AdminFeature,
  AdminOrder,
  AdminUser,
  AssociationInput,
  FeatureChange,
  FeatureState,
  ManagedProduct,
  ManagedVariant,
  Order,
  OrderStatus,
  Product,
  ProductInput,
  UserRole,
  VariantInput,
} from './types'

/** Back office endpoints: the API answers 403 to anyone without the role (RolesGuard). */

/**
 * GET /api/products/manage: every product I can manage, removed ones included
 * (admin: all of them; manager: those of their association, BR12).
 */
export function fetchManagedProducts(): Promise<ManagedProduct[]> {
  return api.get<ManagedProduct[]>('/products/manage')
}

export function createProduct(input: ProductInput): Promise<Product> {
  return api.post<Product>('/products', input)
}

export function updateProduct(id: number, input: Partial<ProductInput>): Promise<Product> {
  return api.patch<Product>(`/products/${id}`, input)
}

/** POST /api/products/:id/image: JPEG, PNG or WebP up to 2 MB (#82); returns the product. */
export function uploadProductImage(id: number, image: File): Promise<Product> {
  const form = new FormData()
  form.append('image', image)
  return upload<Product>(`/products/${id}/image`, form)
}

/** POST /api/products/:id/variants (#118): returns every variant of the product. */
export function addVariant(productId: number, input: VariantInput): Promise<ManagedVariant[]> {
  return api.post<ManagedVariant[]>(`/products/${productId}/variants`, input)
}

/** PATCH /api/products/:id/variants/:variantId: label, stock, price difference or on sale. */
export function updateVariant(
  productId: number,
  variantId: number,
  changes: Partial<VariantInput> & { isActive?: boolean },
): Promise<ManagedVariant[]> {
  return api.patch<ManagedVariant[]>(`/products/${productId}/variants/${variantId}`, changes)
}

/** Soft delete: the product leaves the catalog, past orders keep it (BR6). */
export function deleteProduct(id: number): Promise<void> {
  return api.delete(`/products/${id}`)
}

/** PATCH /api/products/:id with isActive: the product is back in the catalog. */
export function reactivateProduct(id: number): Promise<Product> {
  return api.patch<Product>(`/products/${id}`, { isActive: true })
}

/** GET /api/orders: orders with their customer, newest first (all for an admin). */
export function fetchAllOrders(): Promise<AdminOrder[]> {
  return api.get<AdminOrder[]>('/orders')
}

/** GET /api/orders/export: the same orders as fetchAllOrders, as a CSV file (#83). */
export function fetchOrdersCsv(): Promise<Blob> {
  return requestFile('/orders/export', 'text/csv')
}

/** PATCH /api/orders/:id/status: next step of an order (409 if the step is not allowed). */
export function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  return api.patch<Order>(`/orders/${id}/status`, { status })
}

/** GET /api/associations/manage: every association, active or not. */
export function fetchAdminAssociations(): Promise<AdminAssociation[]> {
  return api.get<AdminAssociation[]>('/associations/manage')
}

/** POST /api/associations: 409 when the name or the slug is taken. */
export function createAssociation(input: AssociationInput): Promise<AdminAssociation> {
  return api.post<AdminAssociation>('/associations', input)
}

/** PATCH /api/associations/:id: isActive false hides it and its products. */
export function updateAssociation(
  id: number,
  input: Partial<AssociationInput>,
): Promise<AdminAssociation> {
  return api.patch<AdminAssociation>(`/associations/${id}`, input)
}

/** GET /api/users: every account with its role and association. */
export function fetchUsers(): Promise<AdminUser[]> {
  return api.get<AdminUser[]>('/users')
}

/** PATCH /api/users/:id/role: a manager needs an association (400 otherwise). */
export function updateUserRole(
  id: number,
  role: UserRole,
  associationId: number | null,
): Promise<AdminUser> {
  return api.patch<AdminUser>(`/users/${id}/role`, {
    role,
    ...(associationId === null ? {} : { associationId }),
  })
}

/** GET /api/features/manage (#237): every feature flag, on or off. */
export function fetchAdminFeatures(): Promise<AdminFeature[]> {
  return api.get<AdminFeature[]>('/features/manage')
}

/** GET /api/features/changes (#237): the last 50 changes, newest first. */
export function fetchFeatureChanges(): Promise<FeatureChange[]> {
  return api.get<FeatureChange[]>('/features/changes')
}

/** PATCH /api/features/:key (#237): on or off, for everyone (null) or some associations. */
export function updateFeature(key: string, state: FeatureState): Promise<AdminFeature> {
  return api.patch<AdminFeature>(`/features/${encodeURIComponent(key)}`, state)
}
