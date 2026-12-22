# 4. Business rules

| ID | Rule | Enforced by |
|---|---|---|
| BR1 | The cart is **local only**: it lives in the browser (Pinia + localStorage), not in the database. | Frontend |
| BR2 | **Checkout requires login.** A visitor is redirected to login, then back to checkout. | Frontend (route guard) + Backend (JWT guard) |
| BR3 | **The server is the source of truth for prices.** On checkout, prices are read from the database; prices sent by the client are ignored. | Backend |
| BR4 | **Stock is checked and decreased in one transaction.** If any product lacks stock, the whole order is rejected (409). | Backend + DB transaction |
| BR5 | **Payment is simulated.** No card data is sent to or stored by the backend: the browser turns a test card into a token (BR15). An order is `CONFIRMED` once paid. | Frontend + Backend |
| BR6 | **Deleting a product deactivates it** (`is_active = false`), so past orders keep their items. Inactive products are hidden from the catalog. | Backend |
| BR7 | `order_items.unit_price` is a **snapshot** of the price at purchase time; later price changes don't affect past orders. | Backend |
| BR8 | Order quantity must be ≥ 1. Price and stock must be ≥ 0. | Backend (DTO validation) + DB constraints |
| BR9 | Only **admins** can manage products and see all orders. Admin accounts are created by seed, never by public sign-up. | Backend (roles guard) |
| BR10 | A customer can only see **their own** orders. | Backend |
| BR11 | Every product is sold by **one association**. A **manager** always belongs to one association (checked by the database: `CHK_users_manager_association`). Deactivating an association hides it and its products; it is never deleted. | Backend + DB constraints |
| BR12 | A **manager** creates, edits and removes only the products of **their own association** (403 otherwise) and cannot move a product to another association. An **admin** manages the products of every association. The role and the association are read from the database at each request, not from the token. | Backend (products service) |
| BR13 | At checkout, the cart is **split into one order per association**, each with its own total; the association prepares it and the customer collects it at its pickup location. The split is all-or-nothing: if one product lacks stock, **no** order is created. | Backend (one transaction) |
| BR14 | An order goes **CONFIRMED → READY → PICKED_UP**, one step at a time, moved by its association (or an admin). The **customer** can cancel only while it is CONFIRMED; the association can also cancel a READY order. A cancelled order gives its **stock back**. PICKED_UP and CANCELLED are final. The date of each step is kept. | Backend (one transaction, row lock) |
| BR15 | **Every order is paid** through the simulated gateway before it exists. The browser checks the test card (Luhn, expiry, CVC) and sends only its **token**; the API charges the token once for the whole cart. A declined card answers **402** and **nothing** is created. Each order keeps its payment (reference, card brand, amount); **cancelling an order refunds it**. | Frontend + Backend (same transaction) |
| BR16 | A product may have **variants** (sizes, colours), each with its **own stock** and an optional price difference (the total never below 0). When a product has active variants, the customer **must choose one** (400 otherwise), the stock checked and decreased is **the variant's**, and the product's stock is the **sum** of its active variants. The order line keeps the label and the price paid; a removed variant stays in past orders. | Backend (products + checkout, same transaction) |
