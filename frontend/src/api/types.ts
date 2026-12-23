/**
 * Shapes returned by the backend API (see the backend *.response.ts files and auth.types.ts).
 * Dates arrive as ISO strings in JSON.
 */

export type UserRole = 'CUSTOMER' | 'MANAGER' | 'ADMIN'

export interface User {
  id: number
  email: string
  firstName: string
  lastName: string
  role: UserRole
  /** Set for managers only. */
  associationId?: number | null
}

export interface AuthResponse {
  accessToken: string
  user: User
}

/** Short form of an association, embedded in each product. */
export interface AssociationSummary {
  id: number
  name: string
  slug: string
  initials: string
}

/** GET /api/associations */
export interface Association extends AssociationSummary {
  description: string | null
  pickupLocation: string | null
  /** #121: products on sale; only in the list of GET /api/associations. */
  productCount?: number
}

/** GET /api/associations/manage (admin): also says whether it is active. */
export interface AdminAssociation extends Association {
  isActive: boolean
}

/** Body of POST /api/associations and PATCH /api/associations/:id (admin). */
export interface AssociationInput {
  name: string
  slug: string
  initials: string
  description: string | null
  pickupLocation: string | null
  isActive?: boolean
}

/** GET /api/users (admin). */
export interface AdminUser {
  id: number
  email: string
  firstName: string
  lastName: string
  role: UserRole
  association: AssociationSummary | null
  createdAt: string
}

/** #118: a size or colour of a product, with its own stock (BR16). */
export interface Variant {
  id: number
  label: string
  /** Added to the price of the product. */
  priceDelta: number
  stock: number
}

/** Back office view of a variant: also the ones no longer sold. */
export interface ManagedVariant extends Variant {
  isActive: boolean
}

/** Body of POST /products/:id/variants; PATCH takes any part of it and isActive. */
export interface VariantInput {
  label: string
  stock: number
  priceDelta: number
}

/** #122: a kind of product (clothes, goodies, tickets...). */
export interface CategorySummary {
  id: number
  name: string
  slug: string
}

/** In the list of categories, with the number of products on sale. */
export interface Category extends CategorySummary {
  productCount: number
}

export interface Product {
  id: number
  name: string
  description: string | null
  price: number
  stock: number
  imageUrl: string | null
  association: AssociationSummary
  /** #122: null or missing for a product without a category. */
  category?: CategorySummary | null
  /** Active variants (#118); empty or missing for a product without sizes. */
  variants?: Variant[]
}

/** Back office view of a product: also the ones removed from the catalog (BR6). */
export interface ManagedProduct extends Product {
  isActive: boolean
  /** Every variant, sold or not. */
  variants?: ManagedVariant[]
}

/** BR14: CONFIRMED -> READY -> PICKED_UP, or CANCELLED. */
export type OrderStatus = 'CONFIRMED' | 'READY' | 'PICKED_UP' | 'CANCELLED'

export interface OrderItem {
  productId: number
  /** #118: the size or colour bought, null for a product without variants. */
  variantId?: number | null
  variantLabel?: string | null
  name: string
  quantity: number
  unitPrice: number
}

export interface Order {
  id: number
  status: OrderStatus
  totalAmount: number
  createdAt: string
  /** Dates of the next steps, null until they happen. */
  readyAt: string | null
  pickedUpAt: string | null
  cancelledAt: string | null
  /** The association that prepares the order, and where to collect it. */
  association: AssociationSummary & { pickupLocation: string | null }
  items: OrderItem[]
  /** Simulated payment (BR15); null for orders placed before payments existed. */
  payment: OrderPayment | null
  /** #119: shown as a QR code while the order is READY; never sent to the staff. */
  pickupCode?: string | null
}

export interface OrderPayment {
  reference: string
  brand: string
  status: 'PAID' | 'REFUNDED'
  refundedAt: string | null
}

/** GET /api/orders (admin): each order also says who placed it. */
export interface AdminOrder extends Order {
  customer: Pick<User, 'id' | 'email' | 'firstName' | 'lastName'>
}

/** Body of POST /api/products and PATCH /api/products/:id (admin). */
export interface ProductInput {
  name: string
  description: string | null
  price: number
  stock: number
  imageUrl: string | null
  associationId: number
  /** #122: null for no category. */
  categoryId: number | null
}

/** Error body sent by NestJS (validation errors put one message per field in an array). */
export interface ApiErrorBody {
  statusCode: number
  message: string | string[]
  error?: string
}
