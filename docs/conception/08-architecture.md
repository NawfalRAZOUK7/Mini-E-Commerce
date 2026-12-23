# 8. Architecture

## Containers

![Architecture diagram](images/architecture.png)

Source: [`diagrams/architecture.mmd`](diagrams/architecture.mmd)

| Container | Image | Port | Role |
|---|---|---|---|
| frontend | Vue.js build served by Nginx | 80 | Static SPA with its security headers (CSP, D24), proxies `/api` to the backend |
| backend | NestJS (Node 24) | 3000 | REST API, auth, business rules, `/metrics` |
| db | MySQL 8 | 3306 | Persistent data (Docker volume) |
| prometheus | Prometheus | 9090 | Scrapes backend metrics |
| grafana | Grafana | 3001 | Dashboards |
| mailpit | Mailpit | 8025 (web), 1025 (SMTP, internal) | Catches the emails of the shop: development and CI only, nothing is really sent (#112) |

## Backend modules (NestJS)

| Module | Responsibility |
|---|---|
| `AuthModule` | Register, login, JWT strategy, roles guard |
| `UsersModule` | User entity and lookup |
| `ProductsModule` | Product CRUD |
| `OrdersModule` | Checkout transaction, order history, statuses, pickup code |
| `AssociationsModule` | Associations of the campus, public pages |
| `PaymentsModule` | Simulated payment gateway (BR15) |
| `AccountModule` | GDPR: export my data, delete my account (BR17) |
| `MailModule` | Emails through SMTP (Mailpit); a failure never blocks the action (#112) |
| `HealthModule` | `/health` |
| `MetricsModule` | `/metrics` for Prometheus |

## Checkout sequence

![Checkout sequence diagram](images/checkout-sequence.png)

Source: [`diagrams/checkout-sequence.mmd`](diagrams/checkout-sequence.mmd)
