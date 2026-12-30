# 6. API contract

Base URL: `/api` · Format: JSON · Auth: `Authorization: Bearer <JWT>`

The interactive documentation will be generated with Swagger (`/api/docs`) during implementation.

## Endpoints

| Method | Endpoint | Access | Description | Success |
|---|---|---|---|---|
| POST | `/auth/register` | Public | Create a customer account. 429 with `Retry-After` after `AUTH_RATE_LIMIT` attempts (10) per minute and IP (#94) | 201 |
| POST | `/auth/login` | Public | Log in, returns a JWT. 429 with `Retry-After` after `AUTH_RATE_LIMIT` attempts (10) per minute and IP (#94) | 200 |
| POST | `/auth/forgot-password` | Public | `{ email }`: emails a link `<APP_URL>/reset-password#token=…`, valid 30 minutes, if an account uses the address. Always 204, so the answer tells nothing about the email. 429 like the login (BR19) | 204 |
| POST | `/auth/reset-password` | Public | `{ token, newPassword }` (8–72 characters): the new password; the link works once and every session of the account ends. 400 unknown, used or expired link. 429 like the login (BR19) | 204 |
| GET | `/auth/me` | Logged in | Current user (`associationId` is set for managers) | 200 |
| PATCH | `/account` | Logged in | Change my name `{ firstName?, lastName? }` (trimmed, 1–100 characters); the email and the role cannot change (400). Returns the user (BR18) | 200 |
| POST | `/account/password` | Logged in | Change my password `{ currentPassword, newPassword }` (8–72 characters, different). Returns `{ accessToken, user }`: my other sessions end (their tokens get 401), this one goes on with the new token. 400 wrong current password, 429 after `AUTH_RATE_LIMIT` attempts per minute (BR18) | 200 |
| GET | `/favorites` | Customer | My favorites still on sale, the last added first, as in the catalog (BR21, #88) | 200 |
| PUT | `/favorites/:productId` | Customer | Keep a product on sale (also when already kept); 404 not on sale | 204 |
| DELETE | `/favorites/:productId` | Customer | Take a product off my favorites (also when it was not there) | 204 |
| GET | `/stock-alerts` | Customer | Ids of the products I wait for (BR21, #125) | 200 |
| PUT | `/stock-alerts/:productId` | Customer | An email once when this product out of stock is back; 404 not on sale, 409 in stock | 204 |
| DELETE | `/stock-alerts/:productId` | Customer | I do not wait for it any more | 204 |
| GET | `/features` | Public | The features that are on, `[{ key, associationIds }]`: `associationIds` is `null` when the feature is on for everyone. A route of a feature that is off answers 404 (#205) | 200 |
| GET | `/account/export` | Logged in | My data as a JSON file (`mes-donnees.json`): account and orders, never the password hash (BR17) | 200 |
| DELETE | `/account` | Customer | Delete my account `{ password }`: anonymised, orders kept. 400 wrong password, 403 staff account, 409 order CONFIRMED or READY (BR17) | 204 |
| GET | `/associations` | Public | List active associations, each with `productCount` (its products on sale, #121) | 200 |
| GET | `/associations/manage` | Admin | Every association, active or not (`isActive`) | 200 |
| GET | `/associations/:slug` | Public | Association details (404 if unknown or inactive) | 200 |
| POST | `/associations` | Admin | Create an association (409 if the name or the slug is taken) | 201 |
| PATCH | `/associations/:id` | Admin | Update it; `isActive: false` hides it and its products (BR11) | 200 |
| GET | `/categories` | Public | Every category in the order of its `position`, each with `productCount` (its products on sale, in active associations, #122) | 200 |
| GET | `/features/manage` | Admin | Every feature flag, on or off: `{ key, description, enabled, associationIds, updatedAt }` (#237) | 200 |
| PATCH | `/features/:key` | Admin | `{ enabled, associationIds? }`: `null` or absent for everyone, else 1 to 40 different association ids; logged with the admin (#237) | 200 / 400 unknown association / 404 unknown flag |
| GET | `/features/changes` | Admin | The last 50 changes, newest first: `{ key, before, after, by, at }` (#237) | 200 |
| GET | `/users` | Admin | Every account with its role and association | 200 |
| PATCH | `/users/:id/role` | Admin | `{ role, associationId? }`; a manager needs an active association (BR11); never my own role (400) | 200 |
| GET | `/products` | Public | One page of the active products of active associations, each with its `association` (id, name, slug, initials), its `category` (id, name, slug, or `null`), its active `variants` (id, label, priceDelta, stock), its `type` (`ITEM` or `TICKET`) and its `event` (`startsAt`, `place`, or `null`). Tickets of events that have started are left out (BR20). Optional `?q=` (words in the name or description), `?association=<slug>`, `?category=<slug>`, `?sort=name\|price_asc\|price_desc\|newest`, `?page=` (from 1), `?limit=` (1–100, default 100). The body is an array; the number of matching products is in the `X-Total-Count` header. 400 for an invalid or unknown parameter | 200 |
| GET | `/products/manage` | Admin, manager | Every product I can manage, active or not: all for an admin, those of my association for a manager (BR12) | 200 |
| GET | `/products/:id` | Public | Product details, with its `association` and its `category` | 200 |
| POST | `/products` | Admin, manager | Create a product, with an optional `categoryId` (400 if the category does not exist; `PATCH` takes it too, `null` removes it). A ticket: `type: "TICKET"`, `eventStartsAt` (ISO) and `eventPlace` required, no variants (400 otherwise, BR20). Admin: `associationId` required. Manager: own association (default), 403 for another one | 201 |
| PATCH | `/products/:id` | Admin, manager | Update a product (only the fields sent; `isActive: true` reactivates it). Manager: own association only, 403 otherwise | 200 |
| DELETE | `/products/:id` | Admin, manager | Deactivate a product. Manager: own association only, 403 otherwise | 204 |
| POST | `/products/:id/image` | Admin, manager | Upload the product photo (multipart field `image`): JPEG, PNG or WebP checked by its bytes, 2 MB max (413 above, 400 for another type). Sets `imageUrl` to `/api/uploads/<uuid>.<ext>` and removes the previous photo. Manager: own association only | 201 |
| POST | `/products/:id/variants` | Admin, manager | Add a variant `{ label, stock, priceDelta? }` (BR16). Returns every variant of the product. 409 if the label exists (any case), 400 if price + priceDelta < 0. Manager: own association only | 201 |
| PATCH | `/products/:id/variants/:variantId` | Admin, manager | Change `label`, `stock`, `priceDelta` or `isActive` (false: no longer sold). Returns every variant; the product stock becomes the sum of the active ones | 200 |
| GET | `/api/uploads/<file>` | Public | The photo itself, served by Nginx from the `uploads` volume (not by the API) | 200 |
| POST | `/orders` | Customer | Checkout with a payment token: returns **one paid order per association** of the cart (BR13, BR15; 402 card declined). An order of tickets only is READY at once, with its `pickupCode`; 409 for a ticket whose event has started (BR20) | 201 |
| GET | `/orders/me` | Customer | My orders, each with its `association` (and pickup location); each line of a ticket has its `event` | 200 |
| GET | `/stats?days=7\|30\|90\|365` | Admin, manager | Dashboard of the period (default 30 days, today included, UTC): `revenue`, `orders`, `averageBasket`, `customers` (cancelled orders left out: they are refunded), `byStatus`, `daily` (one entry per day, zeros included), `topProducts` (5), `lowStock` (products on sale with 5 or fewer left). Every association for an admin, with `associations`; my association only for a manager (BR12). 400 another period, 403 a customer (#84, #92) | 200 |
| GET | `/orders` | Admin, manager | Orders with their `customer` (id, email, first and last name): all for an admin, those of my association for a manager | 200 |
| GET | `/orders/export` | Admin, manager | The same orders as `GET /orders`, as a CSV file for a spreadsheet (`;` separator, decimal comma, UTF-8 with BOM, formulas neutralised) | 200 |
| GET | `/orders/:id/invoice` | Customer, manager, admin | PDF invoice of the order (`FAC-2026-000042.pdf`): my orders for a customer (404 otherwise), my association's for a manager (403 otherwise) | 200 |
| PATCH | `/orders/:id/cancel` | Customer | Cancel my order while it is CONFIRMED, stock given back (404 not mine, 409 too late) | 200 |
| PATCH | `/orders/:id/status` | Admin, manager | `{ "status": "READY" \| "PICKED_UP" \| "CANCELLED" }`, next step only (BR14; 403 another association, 409 step not allowed) | 200 |
| POST | `/orders/pickup` | Admin, manager | Hand over the READY order of the pickup code `{ code }` (case and spaces ignored): it becomes PICKED_UP. 404 if no READY order of my association has this code (#119) | 200 |
| GET | `/health` | Public | Health check (Docker, CI) | 200 |
| GET | `/metrics` | Internal | Prometheus metrics | 200 |

## Examples

### `POST /auth/login`

```json
// request
{ "email": "alice@univ-pau.fr", "password": "secret123" }

// 200 response
{
  "accessToken": "eyJhbGciOi...",
  "user": { "id": 3, "email": "alice@univ-pau.fr", "firstName": "Alice", "role": "CUSTOMER" }
}
```

### `GET /products`

```json
[
  { "id": 1, "name": "BDE Hoodie", "price": 35.00, "stock": 12, "imageUrl": "/img/hoodie.png" }
]
```

### `POST /orders`

```json
// request (prices are NOT sent, see BR3; no card number, only a test token, see BR15)
{
  "items": [ { "productId": 1, "variantId": 3, "quantity": 2 }, { "productId": 4, "quantity": 1 } ],
  "paymentToken": "tok_visa"
}

// 201 response: one order per association (here, products 1 and 4 are sold by two associations)
[
  {
    "id": 42,
    "status": "CONFIRMED",
    "totalAmount": 70.00,
    "createdAt": "2026-11-20T14:05:00Z",
    "association": { "id": 1, "name": "BDE Sciences", "slug": "bde-sciences", "initials": "BDE", "pickupLocation": "Local du BDE, bâtiment Sciences" },
    "items": [ { "productId": 1, "variantId": 3, "variantLabel": "M", "name": "BDE Hoodie", "quantity": 2, "unitPrice": 35.00 } ],
    "payment": { "reference": "pay_3f9a1c0d7e2b4a61", "brand": "visa", "status": "PAID", "refundedAt": null }
  },
  {
    "id": 43,
    "status": "CONFIRMED",
    "totalAmount": 8.00,
    "createdAt": "2026-11-20T14:05:00Z",
    "association": { "id": 2, "name": "BDS Anglet", "slug": "bds-anglet", "initials": "BDS", "pickupLocation": "Gymnase du campus, accueil" },
    "items": [ { "productId": 4, "variantId": null, "variantLabel": null, "name": "Mug", "quantity": 1, "unitPrice": 8.00 } ],
    "payment": { "reference": "pay_3f9a1c0d7e2b4a61", "brand": "visa", "status": "PAID", "refundedAt": null }
  }
]
```

Test tokens of the simulated gateway (the frontend maps the test cards to them):
`tok_visa` and `tok_mastercard` are accepted, `tok_declined` and `tok_insufficient_funds`
answer 402. Any other value is refused (400 when it is not shaped like a token).

```text
```

## Error format

All errors use the same shape:

```json
{ "statusCode": 409, "error": "Conflict", "message": "Not enough stock for product 1 (requested 3, available 2)" }
```

| Code | When |
|---|---|
| 400 | Invalid body (validation failed) |
| 401 | Missing or invalid JWT, wrong credentials |
| 402 | Payment declined by the simulated gateway (nothing is ordered) |
| 403 | Logged in but wrong role |
| 404 | Resource not found or inactive (also a product in the cart that is no longer available) |
| 409 | Email already used, not enough stock |
