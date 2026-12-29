# 8. Architecture

The architecture is described with the [C4 model](https://c4model.com): the system in its
context, the containers that run it, then the components of the backend. The diagrams are
Mermaid sources in [`diagrams/`](diagrams), exported to [`images/`](images) (see the
[index](README.md#updating-a-diagram)).

## 1. Context (C4, level 1)

![C4 context diagram](images/c4-context.png)

Source: [`diagrams/c4-context.mmd`](diagrams/c4-context.mmd)

| Who / what | Uses the system to |
|---|---|
| Visitor | Browse the catalog and the associations, fill a cart kept in the browser |
| Customer (a student) | Order and pay (simulated), follow and cancel orders, show a pickup code or a ticket, keep favorites, be told when a product is back |
| Association manager | Manage the products and the orders of **their** association, see its dashboard |
| Administrator | Manage the associations, the users and their roles, every product and order; see the dashboard of the platform |
| Developer / operator | Change the code (GitHub), publish releases, watch Grafana, restore a backup |
| Email service | Receive the emails of the shop (SMTP). In development and in the CI, Mailpit catches them: nothing reaches a real inbox |
| GitHub, GitLab | GitHub holds the code, runs the CI/CD and the image registry (GHCR); GitLab is a mirror, with the result of the CI |

## 2. Containers (C4, level 2)

![C4 container diagram](images/c4-containers.png)

Source: [`diagrams/c4-containers.mmd`](diagrams/c4-containers.mmd)

Every container is a service of [`docker-compose.yml`](../../docker-compose.yml).

| Container | Technology | Port on the machine | Role |
|---|---|---|---|
| frontend | Vue 3 build served by Nginx | 8081 | Single-page app with its security headers (CSP, D24); proxies `/api` to the backend; serves the product photos itself, read-only; hides `/api/metrics` |
| backend | NestJS 12, Node 26 | 3000 | REST API under `/api`, JWT auth, business rules, emails, `/api/metrics`, one JSON log line per request |
| db | MySQL 8.4 LTS | 3307 | Data, in the `db_data` volume; migrations applied by the backend at start-up |
| backup | MySQL 8.4 image, `mysqldump` | - | A dump of the database and a copy of the photos every day, kept 7 days in the `backups` volume (#108) |
| prometheus | Prometheus 3 | 9090 | Scrapes `/api/metrics` every 10 s, evaluates the alert rules; receives the metrics of k6 |
| grafana | Grafana 13 | 3001 | Provisioned data source and dashboards: **Mini E-Commerce** and **Load test (k6)** |
| mailpit | Mailpit | 8025 | Catches the emails (SMTP on 1025, inside the network only), web inbox |
| k6 | Grafana k6 | - | Only with `--profile load`: the load test of #110 |

Volumes: `db_data` (database), `uploads` (photos, written by the backend, read by Nginx),
`backups`, `prometheus_data`, `grafana_data`. In a browser, everything goes through Nginx
(8081); the other ports are there for the development tools and the monitoring.

## 3. Components of the backend (C4, level 3)

![C4 component diagram of the backend](images/c4-backend-components.png)

Source: [`diagrams/c4-backend-components.mmd`](diagrams/c4-backend-components.mmd)

Each NestJS module has its controller (the routes), its service (the rules) and its entities.
The guards run before every controller.

| Component | Responsibility |
|---|---|
| Guards | `JwtAuthGuard` (a valid token, of an account that still exists and whose password did not change since, BR18), `RolesGuard` (`@Roles`), the association of a manager (BR12, BR14), `ThrottlerGuard` on login, register and the password routes (#94) |
| `AuthModule` | Register, login, forgotten password and reset link (BR19) |
| `AccountModule` | My profile and my password (BR18), GDPR: export my data, delete my account (BR17) |
| `UsersModule` | Users and their roles, for the admin |
| `AssociationsModule` | Public pages of the associations, their management by the admin |
| `CategoriesModule` | Categories of the catalog (#122) |
| `ProductsModule` | Products, sizes and colours with their own stock (BR16), event tickets (BR20), photos |
| `OrdersModule` | Checkout in one transaction (one order per association, stock locked), statuses and pickup code, cancellation, invoice PDF, CSV export |
| `PaymentsModule` | Simulated payment gateway: test cards, refunds (BR15) |
| `StatsModule` | Figures of the dashboards: the platform for the admin, one association for a manager (#92, #84) |
| `FavoritesModule` | Products a customer keeps aside (BR21) |
| `StockAlertsModule` | "Tell me when it is back": one email when the stock comes back (#125) |
| `MailModule` | Emails through SMTP; a failure is logged and counted, never blocks the action (#112) |
| `MonitoringModule` | `/api/health` (with the database), `/api/metrics`, the request logs (#95) |
| Repositories | TypeORM entities and transactions on MySQL |

## 4. Roles and permissions

Four roles (BR11 to BR14). The backend checks every rule; the frontend only hides what a role
cannot do.

| Action | Visitor | Customer | Manager | Admin |
|---|:-:|:-:|:-:|:-:|
| Browse the catalog, the associations, a product | ✓ | ✓ | ✓ | ✓ |
| Fill a cart | ✓ | ✓ | | |
| Register, log in, forgotten password | ✓ | | | |
| Order and pay, my orders, cancel, invoice, ticket | | ✓ | | |
| Favorites, back-in-stock alerts | | ✓ | | |
| My account: name, password, export, delete | | ✓ | ✓ | ✓ |
| Products: create, edit, photo, variants, remove | | | own association | all |
| Orders: list, prepare, hand over, CSV, invoice | | | own association | all |
| Dashboard | | | own association | platform |
| Associations, users and roles | | | | ✓ |

## 5. Data

The data model, with the associations, the variants, the tickets, the favorites and the
back-in-stock alerts, is in [5. Data model](05-data-model.md) (ERD and tables). The schema is
changed only by migrations (`db/migrations`), checked up and down by the CI.

## 6. CI/CD

![CI/CD pipeline](images/ci-cd.png)

Source: [`diagrams/ci-cd.mmd`](diagrams/ci-cd.mmd)

- **Pull request**: one workflow per part (backend, frontend, database, Docker, audit), each
  running only when its files changed; CodeQL for the security. `CI OK` sums them up: it is the
  only check required to merge (D30), and its result is sent to GitLab.
- **Docker**: the images are built once, then the same images are scanned (Trivy), started for
  the smoke tests, the e2e tests (Cypress, axe) and Lighthouse (D41).
- **Main**: every push is mirrored to GitLab and updates the release pull request.
- **Release**: merging the release pull request creates the tag and the GitHub release
  (release-please, D43); the images are built from the tag, scanned and pushed to GHCR (D29).
- **Every night**: the images are scanned again. **Every Monday**: Dependabot opens the updates,
  merged by themselves when `CI OK` is green (minor and patch).
- **By hand**: the load test (k6, D42).

Each workflow is described in the [README](../../README.md#continuous-integration).

## 7. Monitoring

| What | Where | Content |
|---|---|---|
| Metrics | `/api/metrics` (Prometheus format, not reachable through Nginx) | `http_request_duration_seconds` (by method, route and status code), `shop_orders_placed_total`, `shop_revenue_euros_total`, `shop_payments_declined_total`, `shop_orders_cancelled_total`, `shop_mails_sent_total`, `shop_mails_failed_total`, the memory and the event loop of Node |
| Health | `/api/health` | Answers when the API and its database are up (used by Docker and the smoke tests) |
| Dashboards | Grafana, http://localhost:3001 | **Mini E-Commerce**: backend up, orders, revenue, requests per second and per route, p50 and p95, responses by code, memory. **Load test (k6)** |
| Alerts | [`docker/prometheus/alerts.yml`](../../docker/prometheus/alerts.yml), shown in Prometheus and Grafana | `BackendDown` (critical, 1 min), `HighErrorRate` (more than 5 % of 5xx over 5 min), `SlowRequests` (p95 over 1 s for 5 min). What to do: [runbook](../runbook.md#an-alert-fired) |
| Logs | `docker compose logs backend` | One JSON line per request with its `X-Request-Id` (#95), see the [runbook](../runbook.md#logs-95) |

## Checkout sequence

![Checkout sequence diagram](images/checkout-sequence.png)

Source: [`diagrams/checkout-sequence.mmd`](diagrams/checkout-sequence.mmd)
