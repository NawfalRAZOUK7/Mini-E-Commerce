# 2. Use cases

![Use case diagram](images/use-cases.png)

Source: [`diagrams/use-cases.puml`](diagrams/use-cases.puml) (PlantUML)

**Reading the diagram**

- **Customer → Visitor** (generalization): a Customer is a logged-in Visitor and inherits all Visitor use cases.
- **Being logged in is a precondition**, not a use case included everywhere: UC6–UC9 require an authenticated user. Logging in itself is UC5.

## Use case list

| ID | Use case | Actor | Precondition | Related stories |
|---|---|---|---|---|
| UC1 | Browse catalog | Visitor | — | US1 |
| UC2 | View product details | Visitor | — | US2 |
| UC3 | Manage local cart | Visitor | — | US3 |
| UC4 | Register | Visitor | Not logged in | US6 |
| UC5 | Log in | Visitor, Admin | Not logged in | US7 |
| UC6 | Simulated checkout | Customer | Logged in, cart not empty | US4 |
| UC7 | View my orders | Customer | Logged in | US8 |
| UC8 | Manage products | Admin | Logged in as admin | US5 |
| UC9 | View all orders | Admin | Logged in as admin | US9 |

## Main use case: UC6 Simulated checkout

| | |
|---|---|
| **Actor** | Customer |
| **Precondition** | Customer is logged in, cart is not empty |
| **Trigger** | Customer clicks "Checkout" on the cart page |

**Main flow**

1. The system shows the order summary (items, quantities, total).
2. The customer fills a fake payment form and confirms.
3. The system checks stock and recomputes the total from current prices.
4. The system creates the order, decreases stock and empties the cart.
5. The system shows a confirmation page with the order number.

**Alternative flows**

- **3a. Not enough stock** for one product: the order is rejected, nothing is saved, the customer sees which product is the problem and the cart is kept.
- **3b. Product deactivated** since it was added to the cart: same as 3a.
- **Precondition not met (not logged in)**: the system redirects to UC5 Log in, then back to checkout.

**Postcondition**: one order with status `CONFIRMED` exists, stock is updated.

See the [checkout sequence diagram](08-architecture.md#checkout-sequence).
