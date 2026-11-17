# 3. User stories

## From the subject (must-have)

| ID | User story | Acceptance criteria | Priority |
|---|---|---|---|
| US1 | As a user, I want to browse products to see what's available. | Catalog lists active products with name, price and image. Out-of-stock products are visible but marked. | Must |
| US2 | As a user, I want to view product details before deciding. | Detail page shows name, description, price, stock and image. Unknown or inactive id shows a "not found" page. | Must |
| US3 | As a user, I want to add products to a cart to prepare a purchase. | Cart is stored in the browser (localStorage). Quantities can be changed and items removed. Quantity cannot exceed stock. Cart survives a page reload. | Must |
| US4 | As a user, I want to simulate a checkout to finalize my order. | Requires login. Fake payment form, no real payment. Order is created, stock decreases, cart is emptied, confirmation shows the order number. | Must |
| US5 | As an admin, I want to add products to manage inventory. | Admin can create, edit and deactivate products. A non-admin user gets 403. | Must |

## Added (customer accounts)

| ID | User story | Acceptance criteria | Priority |
|---|---|---|---|
| US6 | As a visitor, I want to create an account so I can order. | Email must be unique and valid. Password at least 8 characters, stored hashed (bcrypt). | Should |
| US7 | As a user, I want to log in to access my account. | Valid credentials return a JWT. Wrong credentials return 401 with a generic message. | Should |
| US8 | As a customer, I want to see my past orders. | Shows only my orders, newest first, with items, quantities and total. | Should |
| US9 | As an admin, I want to see all orders. | Admin-only list with customer, date and total. | Should |

**Priority**: *Must* = required by the subject, delivered first. *Should* = added by the team, delivered after the must-haves.
