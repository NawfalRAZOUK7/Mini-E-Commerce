# 8. Architecture

## Containers

![Architecture diagram](images/architecture.png)

Source: [`diagrams/architecture.mmd`](diagrams/architecture.mmd)

| Container | Image | Port | Role |
|---|---|---|---|
| frontend | Vue.js build served by Nginx | 80 | Static SPA, proxies `/api` to the backend |
| backend | NestJS (Node 24) | 3000 | REST API, auth, business rules, `/metrics` |
| db | MySQL 8 | 3306 | Persistent data (Docker volume) |
| prometheus | Prometheus | 9090 | Scrapes backend metrics |
| grafana | Grafana | 3001 | Dashboards |

## Backend modules (NestJS)

| Module | Responsibility |
|---|---|
| `AuthModule` | Register, login, JWT strategy, roles guard |
| `UsersModule` | User entity and lookup |
| `ProductsModule` | Product CRUD |
| `OrdersModule` | Checkout transaction, order history |
| `HealthModule` | `/health` |
| `MetricsModule` | `/metrics` for Prometheus |

## Checkout sequence

![Checkout sequence diagram](images/checkout-sequence.png)

Source: [`diagrams/checkout-sequence.mmd`](diagrams/checkout-sequence.mmd)
