# 5. Data model

![Entity relationship diagram](images/erd.png)

Source: [`diagrams/erd.mmd`](diagrams/erd.mmd)

## Relationships

- A **user** places 0..n **orders**; an order belongs to exactly 1 user.
- An **order** contains 1..n **order items**.
- A **product** appears in 0..n order items.

## Tables

### `users`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| email | VARCHAR(255) | NOT NULL, UNIQUE |
| password_hash | VARCHAR(255) | NOT NULL |
| first_name | VARCHAR(100) | NOT NULL |
| last_name | VARCHAR(100) | NOT NULL |
| role | ENUM('CUSTOMER','ADMIN') | NOT NULL, default `CUSTOMER` |
| created_at / updated_at | DATETIME | NOT NULL |

### `products`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| name | VARCHAR(150) | NOT NULL |
| description | TEXT | NULL |
| price | DECIMAL(10,2) | NOT NULL, ≥ 0 |
| stock | INT | NOT NULL, ≥ 0 |
| image_url | VARCHAR(500) | NULL |
| is_active | BOOLEAN | NOT NULL, default `true` |
| created_at / updated_at | DATETIME | NOT NULL |

### `orders`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| user_id | INT | FK → users.id, NOT NULL, indexed |
| status | ENUM('CONFIRMED','CANCELLED') | NOT NULL, default `CONFIRMED` |
| total_amount | DECIMAL(10,2) | NOT NULL, ≥ 0 |
| created_at | DATETIME | NOT NULL |

### `order_items`

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto increment |
| order_id | INT | FK → orders.id, NOT NULL, ON DELETE CASCADE |
| product_id | INT | FK → products.id, NOT NULL |
| quantity | INT | NOT NULL, ≥ 1 |
| unit_price | DECIMAL(10,2) | NOT NULL (price snapshot, see BR7) |

## Migrations and seeds

| | Location | Content |
|---|---|---|
| Entities | `backend/src/{users,products,orders}/*.entity.ts` | The model above, as TypeORM classes |
| Migrations | `db/migrations/` | Generated from the entities (`npm run migration:generate`), reviewed, then committed |
| Seeds | `db/seeds/` | 1 admin account (bcrypt-hashed password) and 10 sample products, one of them out of stock |

- `synchronize` is disabled: the schema only changes through migrations (D4).
- Seeds are **idempotent**: an existing admin (same email) or product (same name) is skipped.
- In Docker, the backend applies pending migrations and runs the seeds on start-up
  (`backend/docker-entrypoint.sh`), so `docker compose up` gives a ready database.
- Consistency check: after `migration:run`, `migration:generate` must answer
  *"No changes in database schema were found"*.
