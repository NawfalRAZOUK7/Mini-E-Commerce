# 7. Frontend pages

| Route | Page | Access | Use cases |
|---|---|---|---|
| `/` | Home | Public | |
| `/catalogue` | Catalog: search, sort, filters by association and by category (`?category=<slug>`, #122) | Public | UC1 |
| `/products/:id` | Product details, with links to its association and its category; for a ticket, the date and place of its event and the seats left (BR20) | Public | UC1 |
| `/associations` | The associations of the campus: description, pickup place, number of products (#121) | Public | UC1 |
| `/associations/:slug` | Page of one association: description, pickup place, its products (#121) | Public | UC1 |
| `/account` | My account: change my name and my password (BR18, #87), download my data, delete my account (BR17, #124) | Logged in | UC6 |
| `/cart` | Cart | Public | UC2 |
| `/register` | Register | Public | UC3 |
| `/login` | Log in, with a link to the forgotten password | Public | UC3 |
| `/forgot-password` | Ask for a link to choose a new password; the same message whatever the email (BR19, #113) | Visitors | UC3 |
| `/reset-password#token=…` | The page of the link: choose a new password, then log in again; reads the secret and removes it from the address (BR19, #113) | Public | UC3 |
| `/checkout` | Simulated checkout | Customer | UC4 |
| `/favorites` | My favorites: the cards of the products I keep aside, the heart takes one off (BR21, #88). Every card has a heart for a customer; the product page also offers, out of stock, an email when it is back (#125) | Customer | UC5 |
| `/orders` | My orders; an order of tickets shows the ticket: event and QR code to show at the entrance (BR20) | Customer | UC5 |
| `/admin/dashboard` | Dashboard of every association: revenue, orders, average basket, customers, low stock, revenue per day (chart with a table), orders by status, best sellers, revenue per association; 7 days to 1 year (#92). `/admin` opens it | Admin | UC9 |
| `/admin/products` | Product management | Admin | UC7 |
| `/admin/orders` | All orders | Admin | UC8 |
| `/admin/associations` | Associations | Admin | UC10 |
| `/admin/users` | Users and roles | Admin | UC10 |
| `/manager/dashboard` | The same dashboard, for my association only (#84). `/manager` opens it | Manager | UC9 |
| `/manager/orders` | Orders of my association: tabs to prepare and to hand over, status steps (same page as `/admin/orders`, BR14) | Manager | UC8 |
| `/manager/products` | Products of my association (same page as `/admin/products`, BR12); editing a product also edits its sizes and colours, each with its stock (BR16) | Manager | UC7 |

## Navigation

- **Navbar**: Catalog · Cart (item count) · Log in / My account · Admin links (admins) · My products · Orders (managers, no cart)
- **Route guards**: `/checkout` and `/orders` redirect to `/login?redirect=...` when not logged in. `/admin/*` is reserved to admins, `/manager/*` to association managers.

## State (Pinia)

| Store | Content | Persistence |
|---|---|---|
| `cart` | Items `{ productId, name, price, quantity }`, count, total | localStorage |
| `auth` | JWT, current user, role | localStorage |
