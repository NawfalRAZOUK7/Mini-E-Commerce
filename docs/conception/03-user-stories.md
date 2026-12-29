# 3. User stories

Each story says who needs what and why, with its acceptance criteria: the story is done when all
of them hold, and the automated tests check them. The stories are grouped by actor, in the order
of the [use cases](02-use-cases.md).

**Origin**: *Subject* = required by the subject of the project, *Added* = added to meet the needs
of the associations; then the version that delivered the story (and the ones that extended it).

## Catalog and cart

| ID | User story | Acceptance criteria | Origin |
|---|---|---|---|
| US1 | As a visitor, I want to browse the products to see what is available. | Only the active products of the active associations appear, with photo, name, price and association. An out-of-stock product stays visible and is marked. The tickets of an event that has started disappear. The catalog is paginated. | Subject, 0.2 |
| US2 | As a visitor, I want to search, filter and sort the products to find quickly what I want. | Search in the name and the description; filters by association and by category; sort by name, price up or down, newest. The filters stay in the address (a link that can be shared). An invalid parameter is refused (400). | Added, 0.7 and 0.10 |
| US3 | As a visitor, I want to see the details of a product before deciding. | The page shows name, description, price, stock, photo, association and category; the sizes and colours with their stock; for a ticket, the date, the place and the seats left. An unknown or removed product shows "not found" (404). | Subject, 0.2 |
| US4 | As a visitor, I want to discover the associations of the campus to know their products and where to pick them up. | One page per association: description, pickup place, number and list of its products on sale. A deactivated association is no longer visible. | Added, 0.7 |
| US5 | As a visitor, I want to add products to a cart to prepare my purchase. | The cart is kept in the browser (not in the database) and survives a reload. Quantities can be changed and lines removed; a quantity never exceeds the stock; a product with sizes requires choosing one. | Subject, 0.2 |

## Account

| ID | User story | Acceptance criteria | Origin |
|---|---|---|---|
| US6 | As a visitor, I want to create an account so I can order. | Valid and unique email (409 otherwise); password of 8 to 72 characters, stored hashed (bcrypt); the new account is always a customer. At most 10 attempts per minute and per IP address (429). | Added, 0.1 |
| US7 | As a user, I want to log in to reach my space. | Good credentials give a JWT valid for one hour; wrong ones always give the same message (401), without telling whether the email exists. Same limit as the registration. | Added, 0.1 |
| US8 | As a user, I want to receive a link when I forget my password, to get my account back. | The answer is the same whether the email has an account or not. The link works for 30 minutes, once, and only the last one asked for is valid; the new password ends every session. | Added, 0.10 |
| US9 | As a logged-in user, I want to change my name and my password to keep my account up to date. | The name changes, the email and the role do not. Changing the password asks for the current one (400 otherwise) and ends the other sessions: their tokens are refused (401). | Added, 0.10 |
| US10 | As a customer, I want to download my data and be able to delete my account (GDPR). | The export gives the account and the orders in JSON, never the password. The deletion asks for the password and is refused while an order is in progress (409); the account is anonymised, its orders stay for the associations, and nobody can log in to it any more. | Added, 0.7 |

## Purchase and follow-up

| ID | User story | Acceptance criteria | Origin |
|---|---|---|---|
| US11 | As a customer, I want to pay for my cart to complete my order. | Login required (redirect, then back to the payment). The test card is checked by the browser, which only sends a token; a declined card gives 402 and nothing is created. The cart gives one paid order per association, in one transaction: prices read from the database, stock checked and decreased, all or nothing (409 if a stock is short). The cart is emptied and the confirmation shows the numbers. | Subject, 0.2; 0.5 and 0.6 |
| US12 | As a customer, I want to follow my orders to know when to collect them. | My orders only, newest first, with their association and pickup place. Statuses `CONFIRMED` (paid), `READY`, `PICKED_UP` (handed over), `CANCELLED`. When an order is ready, I get an email and see my pickup code as a QR code. | Added, 0.1; 0.5 and 0.7 |
| US13 | As a customer, I want to cancel an order to change my mind. | Possible while it is not ready (409 afterwards); the order is refunded and the stock given back. | Added, 0.5 |
| US14 | As a customer, I want to download the invoice of an order. | A numbered PDF invoice (`FAC-2026-000042`) with the lines, the total and the payment; only for my orders (404 otherwise). | Added, 0.6 |
| US15 | As a customer, I want to buy a ticket for an event to get in. | A ticket has a date, a place and a number of seats; it can no longer be bought once the event has started (409). An order of tickets only is ready at once: its code is the ticket, shown at the entrance. | Added, 0.10 |
| US16 | As a customer, I want to keep products as favorites to find them later. | A heart on every card and every product page; the Favorites page only shows what is still on sale. | Added, 0.10 |
| US17 | As a customer, I want to be told when a sold-out product is back, so as not to miss it. | Offered only on a sold-out product (409 otherwise). When the stock goes up (edit, new size, cancelled order), every waiting customer gets a single email. | Added, 0.10 |
| US18 | As a user, I want a dark mode to read comfortably. | A switch in the header, the choice is kept; the theme of the system is followed by default; the contrasts meet WCAG AA in both themes. | Added, 0.7 |

## Managing an association

| ID | User story | Acceptance criteria | Origin |
|---|---|---|---|
| US19 | As a manager, I want to manage the products of my association to keep its catalog up to date. | Create, edit, add a photo (JPEG, PNG or WebP, 2 MB at most), take off sale and put back on sale. A product taken off sale stays in the past orders. A product of another association is refused (403). | Added, 0.6 |
| US20 | As a manager, I want to offer sizes and colours, each with its stock, to sell clothes. | Each variant has its label (unique), its stock and a price difference; the stock of the product is the sum of its active variants; a removed variant stays in the past orders. | Added, 0.7 |
| US21 | As a manager, I want to sell tickets for the events of my association. | A product of type ticket requires a date and a place and has no size; its stock is its number of seats. | Added, 0.10 |
| US22 | As a manager, I want to prepare and hand over the orders of my association. | Tabs "to prepare" and "to hand over". One step at a time: ready (pickup code and email to the customer), then handed over by scanning or typing the code. The manager can cancel a ready order (refunded, stock given back). | Added, 0.6 and 0.7 |
| US23 | As a manager, I want to export my orders to work on them in a spreadsheet. | A CSV file that Excel reads (separator `;`, decimal comma, UTF-8) with the same orders as the list; formulas are neutralised. | Added, 0.7 |
| US24 | As a manager, I want a dashboard of my association to follow my sales. | Over 7, 30, 90 or 365 days: revenue, orders, average basket, customers, revenue per day (chart and table), orders by status, best sellers, products almost sold out (5 or less). Cancelled orders do not count. | Added, 0.10 |

## Administration of the platform

| ID | User story | Acceptance criteria | Origin |
|---|---|---|---|
| US25 | As an administrator, I want to add and manage the products to manage the inventory. | The same pages as the manager, for every association; a customer who tries gets 403. | Subject, 0.2 |
| US26 | As an administrator, I want to see and move forward every order. | Every order with its customer, with the same tabs, the same steps and the same CSV export as the manager. | Added, 0.2 |
| US27 | As an administrator, I want to manage the associations of the campus. | Create, edit (name, initials, description, pickup place), deactivate: a deactivated association and its products disappear; it is never deleted. Unique name and slug (409). | Added, 0.5 |
| US28 | As an administrator, I want to give the roles to the users. | An account becomes customer, manager (of an active association, required) or administrator; an administrator never changes their own role. | Added, 0.5 |
| US29 | As an administrator, I want a dashboard of the platform. | The dashboard of US24 for every association, with the revenue of each one. | Added, 0.10 |

Until version 1.0.0 the stories were numbered in the order they were written (US1 to US9); they
are now numbered by actor, and the comments of the code use the new numbers.
