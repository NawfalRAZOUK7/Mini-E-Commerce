import { api } from './http'
import type {
  AdminAssociation,
  AdminOrder,
  AdminUser,
  AssociationInput,
  Order,
  OrderStatus,
  Product,
  ProductInput,
  UserRole,
} from './types'

/** Admin endpoints: the API answers 403 to anyone else (RolesGuard). */

export function createProduct(input: ProductInput): Promise<Product> {
  return api.post<Product>('/products', input)
}

export function updateProduct(id: number, input: Partial<ProductInput>): Promise<Product> {
  return api.patch<Product>(`/products/${id}`, input)
}

/** Soft delete: the product leaves the catalog, past orders keep it (BR6). */
export function deleteProduct(id: number): Promise<void> {
  return api.delete(`/products/${id}`)
}

/** GET /api/orders: orders with their customer, newest first (all for an admin). */
export function fetchAllOrders(): Promise<AdminOrder[]> {
  return api.get<AdminOrder[]>('/orders')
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
