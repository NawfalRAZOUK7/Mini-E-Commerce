# 7. Frontend pages

| Route | Page | Access | Use cases |
|---|---|---|---|
| `/` | Catalog | Public | UC1 |
| `/products/:id` | Product details | Public | UC2 |
| `/cart` | Cart | Public | UC3 |
| `/register` | Register | Public | UC4 |
| `/login` | Log in | Public | UC5 |
| `/checkout` | Simulated checkout | Customer | UC6 |
| `/orders` | My orders | Customer | UC7 |
| `/admin/products` | Product management | Admin | UC8 |
| `/admin/orders` | All orders | Admin | UC9 |

## Navigation

- **Navbar**: Catalog · Cart (item count) · Log in / My account · Admin (admins only)
- **Route guards**: `/checkout` and `/orders` redirect to `/login?redirect=...` when not logged in. `/admin/*` is reserved to admins.

## State (Pinia)

| Store | Content | Persistence |
|---|---|---|
| `cart` | Items `{ productId, name, price, quantity }`, count, total | localStorage |
| `auth` | JWT, current user, role | localStorage |
