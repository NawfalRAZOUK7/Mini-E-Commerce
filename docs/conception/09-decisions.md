# 9. Design decisions

Short records of the main choices, so they can be explained during the defense.

### D1 — Customer accounts in addition to admin

- **Context**: the subject only requires admin product management; customer login isn't listed.
- **Decision**: customers have accounts; checkout requires login.
- **Why**: a real shop links orders to a buyer, and it enables order history (US8). It also gives more meaningful tests (auth, roles).
- **Trade-off**: more work than the minimal MVP, so must-haves (US1–US5) are delivered first.

### D2 — Cart stored in the browser

- **Decision**: the cart is kept in Pinia + localStorage, not in the database.
- **Why**: required by the subject ("cart (local only)") and simpler: no cart tables, no sync.
- **Consequence**: the server must re-check prices and stock at checkout (BR3, BR4).

### D3 — Soft delete for products

- **Decision**: `DELETE /products/:id` sets `is_active = false`.
- **Why**: old orders still reference the product; a hard delete would break them.

### D4 — TypeORM with migrations

- **Decision**: TypeORM (`@nestjs/typeorm`), migrations in `db/`, `synchronize` disabled.
- **Why**: the subject requires migrations; TypeORM is the most documented ORM with NestJS and supports MySQL well.

### D5 — JWT authentication

- **Decision**: stateless JWT in the `Authorization` header, bcrypt for passwords, role guard for admin routes.
- **Why**: simple to scale and to test; no server session to store.

### D6 — Simulated payment

- **Decision**: fake payment form, no card data leaves the browser, orders go straight to `CONFIRMED`.
- **Why**: required by the subject ("simulated checkout") and avoids handling sensitive data.
