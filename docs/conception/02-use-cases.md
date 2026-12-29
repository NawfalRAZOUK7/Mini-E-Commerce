# 2. Use cases

![Use case diagram](images/use-cases.png)

Source: [`diagrams/use-cases.puml`](diagrams/use-cases.puml) (PlantUML)

**Reading the diagram**

- The rectangle is the boundary of the system; the actors stand outside it, and a plain line links
  an actor to the use cases it takes part in.
- **Customer → Visitor** and **Administrator → Manager** are generalizations: a customer is a
  visitor who logged in and inherits all its use cases; an administrator has every use case of a
  manager, on every association instead of one.
- **Being logged in is a precondition**, not a use case included everywhere: every use case of the
  customer, the manager and the administrator requires it. Logging in itself is part of UC3.
- The **email service** is a secondary actor: it tells the customer that an order is ready (UC5,
  UC8) and that a product is back in stock (UC5).

## Use case list

| ID | Use case | Actors | Precondition | User stories |
|---|---|---|---|---|
| UC1 | Browse the catalog and the associations | Visitor | — | US1, US2, US3, US4 |
| UC2 | Manage the cart | Visitor | — | US5 |
| UC3 | Register and log in | Visitor | Not logged in (except changing a forgotten password) | US6, US7, US8 |
| UC4 | Place an order | Customer | Logged in, cart not empty | US11, US15 |
| UC5 | Follow the orders and pick one up | Customer, email service | Logged in | US12, US13, US14, US16, US17 |
| UC6 | Manage the account and its data | Customer | Logged in | US9, US10, US18 |
| UC7 | Manage the products | Manager, Administrator | Logged in as manager (own association) or administrator | US19, US20, US21, US25 |
| UC8 | Prepare and hand over the orders | Manager, Administrator, email service | Same | US22, US23, US26 |
| UC9 | See the dashboard | Manager, Administrator | Same | US24, US29 |
| UC10 | Manage the associations and the roles | Administrator | Logged in as administrator | US27, US28 |

## Main use case: UC4 Place an order

Placing an order is the most important use case: it involves the payment and the stock.

| | |
|---|---|
| **Main actor** | Customer |
| **Secondary actors** | None: the payment is simulated by the application itself |
| **Precondition** | The customer is logged in and the cart is not empty |
| **Trigger** | The customer clicks "Checkout" on the cart page |

**Main flow**

1. The system shows the summary of the cart, with the quantities and the total.
2. The customer types a test card and confirms.
3. The browser checks the card and turns it into a token; only the token is sent to the server.
4. The system reads the prices from the database, locks the products and checks the stock.
5. The system charges the token, creates one order per association and decreases the stock, in
   one transaction.
6. The system empties the cart and shows the numbers of the orders.

**Alternative flows**

- **1a. Not logged in**: the system redirects to the login (UC3), then back to the checkout.
- **3a. Card declined**: the system says so (402) and nothing is created; the cart is kept.
- **4a. Not enough stock** for one product: no order is created (409), the customer sees which
  product is the problem and the cart is kept.
- **4b. Product taken off sale** since it was added to the cart (404), or **event already
  started** for a ticket (409): nothing is created and the cart is kept, as in 4a.

**Postcondition**: one paid order exists for each association of the cart, with the status
`CONFIRMED`, and the stock is up to date. An order of tickets only is `READY` at once, with its
pickup code (BR20).

See the [checkout sequence diagram](08-architecture.md#checkout-sequence) and the
[order statuses](04-business-rules.md) (BR14).
