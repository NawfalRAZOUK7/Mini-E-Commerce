# 5. Data model

![Entity relationship diagram](images/erd.png)

Source: [`diagrams/erd.mmd`](diagrams/erd.mmd)

## Relationships

- An **association** sells 0..n **products**; a product belongs to exactly 1 association.
- A **category** (clothes, goodies, tickets…) groups 0..n **products**; a product is in 0..1 category (#122).
- A **manager** (user with the `MANAGER` role) belongs to exactly 1 association (BR11).
- A **user** places 0..n **orders**; an order belongs to exactly 1 user.
- An **order** is prepared by exactly 1 **association**: a cart is split into one order per association (BR13).
- An **order** contains 1..n **order items**.
- An **order** has 0..1 **payment** (orders placed before v0.7.0 have none, BR15).
- A **product** has 0..n **variants** (sizes, colours), each with its own stock (BR16).
- A **product** appears in 0..n order items; an order item names 0..1 variant.
- A **customer** keeps 0..n **favorites** and waits for 0..n products out of stock (**stock alerts**), each product once (BR21).

## Tables

### `associations`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| name | VARCHAR(120) | NOT NULL, UNIQUE |
| slug | VARCHAR(120) | NOT NULL, UNIQUE (used in URLs) |
| initials | VARCHAR(4) | NOT NULL (logo text: "BDE") |
| description | TEXT | NULL |
| pickup_location | VARCHAR(255) | NULL (where orders are collected) |
| is_active | BOOLEAN | NOT NULL, default `true` |
| created_at / updated_at | DATETIME | NOT NULL |

### `users`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| email | VARCHAR(255) | NOT NULL, UNIQUE |
| password_hash | VARCHAR(255) | NOT NULL |
| first_name | VARCHAR(100) | NOT NULL |
| last_name | VARCHAR(100) | NOT NULL |
| role | ENUM('CUSTOMER','MANAGER','ADMIN') | NOT NULL, default `CUSTOMER` |
| association_id | INT | FK → associations.id, NULL; required for managers (CHECK, BR11) |
| deleted_at | DATETIME | NULL; set when the customer deleted their account: the row is then anonymised (BR17) |
| password_changed_at | DATETIME | NULL; last change of the password: the tokens issued before it are refused (BR18, #87) |
| password_reset_hash | CHAR(64) | NULL, UNIQUE; SHA-256 of the secret of the last "forgotten password" link, never the secret itself (BR19, #113) |
| password_reset_expires_at | DATETIME | NULL; end of that link (30 minutes); both columns are cleared when the password changes |
| created_at / updated_at | DATETIME | NOT NULL |

### `categories`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| name | VARCHAR(60) | NOT NULL, UNIQUE |
| slug | VARCHAR(60) | NOT NULL, UNIQUE (used in the URL of the catalog) |
| position | INT | NOT NULL, default `0` (order of the filters) |

### `products`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| association_id | INT | FK → associations.id, NOT NULL, indexed |
| category_id | INT | FK → categories.id, NULL, indexed; set to NULL if the category is deleted (#122) |
| name | VARCHAR(150) | NOT NULL |
| description | TEXT | NULL |
| price | DECIMAL(10,2) | NOT NULL, ≥ 0 |
| stock | INT | NOT NULL, ≥ 0 |
| type | ENUM('ITEM','TICKET') | NOT NULL, default `ITEM` (#123) |
| event_starts_at | DATETIME | NULL; start of the event of a ticket |
| event_place | VARCHAR(150) | NULL; place of the event; CHECK: a ticket has both (BR20) |
| image_url | VARCHAR(500) | NULL |
| is_active | BOOLEAN | NOT NULL, default `true` |
| created_at / updated_at | DATETIME | NOT NULL |

### `product_variants`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| product_id | INT | FK → products.id, NOT NULL, ON DELETE CASCADE |
| label | VARCHAR(60) | NOT NULL, UNIQUE with product_id ("M", "Noir") |
| price_delta | DECIMAL(10,2) | NOT NULL, default 0 (added to the product price) |
| stock | INT | NOT NULL, ≥ 0 |
| is_active | BOOLEAN | NOT NULL, default `true` (false: no longer sold) |
| created_at | DATETIME | NOT NULL |

### `orders`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| user_id | INT | FK → users.id, NOT NULL, indexed |
| association_id | INT | FK → associations.id, NOT NULL, indexed (BR13) |
| status | ENUM('CONFIRMED','READY','PICKED_UP','CANCELLED') | NOT NULL, default `CONFIRMED` (BR14) |
| total_amount | DECIMAL(10,2) | NOT NULL, ≥ 0 |
| created_at | DATETIME | NOT NULL |
| ready_at / picked_up_at / cancelled_at | DATETIME | NULL until the order reaches that step |
| pickup_code | VARCHAR(8) | NULL until READY, indexed; shown to the customer as a QR code (BR14, #119) |

### `order_items`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| order_id | INT | FK → orders.id, NOT NULL, ON DELETE CASCADE |
| product_id | INT | FK → products.id, NOT NULL |
| variant_id | INT | FK → product_variants.id, NULL, ON DELETE SET NULL (BR16) |
| variant_label | VARCHAR(60) | NULL (label snapshot, like the price) |
| quantity | INT | NOT NULL, ≥ 1 |
| unit_price | DECIMAL(10,2) | NOT NULL (price snapshot, see BR7) |

### `payments`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| order_id | INT | FK → orders.id, NOT NULL, UNIQUE, ON DELETE CASCADE |
| reference | VARCHAR(40) | NOT NULL (same for the orders paid in one checkout) |
| brand | VARCHAR(20) | NOT NULL (`visa`, `mastercard`: never the card number, BR5) |
| amount | DECIMAL(10,2) | NOT NULL (the total of the order) |
| status | ENUM('PAID','REFUNDED') | NOT NULL, default `PAID` |
| created_at | DATETIME | NOT NULL |
| refunded_at | DATETIME | NULL until the order is cancelled |

### `favorites`

| Column | Type | Constraints |
|---|---|---|
| user_id | INT | PK (with product_id), FK → users.id, ON DELETE CASCADE |
| product_id | INT | PK (with user_id), FK → products.id, ON DELETE CASCADE, indexed |
| created_at | DATETIME | NOT NULL; the list shows the last added first (BR21, #88) |

### `stock_alerts`

| Column | Type | Constraints |
|---|---|---|
| user_id | INT | PK (with product_id), FK → users.id, ON DELETE CASCADE |
| product_id | INT | PK (with user_id), FK → products.id, ON DELETE CASCADE, indexed |
| created_at | DATETIME | NOT NULL; the row is removed once the email is sent (BR21, #125) |

### `feature_flags`

| Column | Type | Constraints |
|---|---|---|
| key | VARCHAR(60) | PK; the name used in the code (`promo-codes`, `membership`…) |
| description | VARCHAR(255) | NOT NULL; shown on the admin page |
| enabled | BOOLEAN | NOT NULL, default `false`; seeded off (#205) |
| updated_at | DATETIME | NOT NULL |

### `feature_flag_associations`

| Column | Type | Constraints |
|---|---|---|
| flag_key | VARCHAR(60) | PK (with association_id), FK → feature_flags.key, ON DELETE CASCADE |
| association_id | INT | PK (with flag_key), FK → associations.id, ON DELETE CASCADE, indexed |

A flag that is on with no row here is on for everyone; with rows, only for the shops of these
associations (#205).

### `feature_flag_changes`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| flag_key | VARCHAR(60) | FK → feature_flags.key, ON DELETE CASCADE, indexed |
| user_id | INT | NULL, FK → users.id, ON DELETE SET NULL, indexed; the admin who saved |
| enabled_before, enabled_after | BOOLEAN | NOT NULL |
| associations_before, associations_after | VARCHAR(255) | NULL = everyone, else the ids as `1,4` |
| created_at | DATETIME | NOT NULL |

One row per change saved on the admin page (#237); a save that changes nothing writes no row.

## Migrations and seeds

| | Location | Content |
|---|---|---|
| Entities | `backend/src/{associations,categories,users,products,orders,payments}/*.entity.ts` (variants: `products/product-variant.entity.ts`) | The model above, as TypeORM classes |
| Migrations | `db/migrations/` | Generated from the entities (`npm run migration:generate`), reviewed, then committed |
| Seeds | `db/seeds/` | The feature flags of v1.1.0 to v1.3.0, all off (#205); 6 associations, 5 categories (clothes, goodies, stationery, food, tickets), 1 admin and 1 manager account (bcrypt-hashed passwords), 10 sample products spread over the associations and the categories (the gala and the welcome party are tickets, #123), one of them out of stock; sizes S to XL for the sweat and the T-shirt (#118) |

- `synchronize` is disabled: the schema only changes through migrations (D4).
- Seeds are **idempotent**: an existing association (same slug), user (same email) or product (same name) is skipped; an existing sample product is moved to its association.
- Migration `AddAssociations` gives the products that already exist to a first association, "BDE Sciences".
- In Docker, the backend applies pending migrations and runs the seeds on start-up
  (`backend/docker-entrypoint.sh`), so `docker compose up` gives a ready database.
- Consistency check: after `migration:run`, `migration:generate` must answer
  *"No changes in database schema were found"*.
