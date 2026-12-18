# Roadmap

Single reference for the project plan. Updated in the same pull request as the work it describes.

Versions follow [Semantic Versioning](https://semver.org): `0.x.y` while the project is in
development, **`1.0.0` for the delivered version**. Each version gets a Git tag and a GitHub Release.

## Versions

Priorities: **P1** must be in the delivered version, **P2** if time allows, **P3** backlog after v1.0.0.

| Version | Goal | Epic | Status |
|---|---|---|---|
| **v0.1.0** | Backend MVP: database, auth, products, orders | #3 – #9 | ✅ Released |
| **v0.2.0** | CI pipeline + frontend MVP | #31, #11 – #18 | ✅ Released |
| **v0.3.0** | Monitoring: `/api/health`, `/api/metrics`, Prometheus, Grafana | #10, #23 | ✅ Released |
| **v0.4.0** | Design system: identity, component kit, mobile layout, home page | #69 | 🟡 In progress |
| **v0.5.0** | Associations and roles: `MANAGER` role, ownership, orders per association, statuses | #73 | ⏳ |
| **v0.6.0** | Manager space: products, orders, images, stock alerts, CSV, stats | #79 | ⏳ |
| **v0.7.0** | Customer side: search, filters, pagination, profile, favorites, invoice, dark mode | #85 | ⏳ |
| **v0.8.0** | Admin dashboard and DevOps: Swagger, rate limiting, logs, CD, e2e, staging | #91 | ⏳ |
| **v1.0.0** | Documentation, presentation, final polish — **delivered version** | #24, #25, #97 | 🎯 |

Out of scope: real payment (the checkout stays simulated), real-time chat, translations.

## Roles

| Role | Who | Can |
|---|---|---|
| Visitor | Anyone | Browse the catalog, fill a local cart |
| `CUSTOMER` | Student | + Order, follow and cancel their orders, profile, favorites |
| `MANAGER` | Member of an association (one association) | Products and orders of **their** association, order status, stats |
| `ADMIN` | Platform | Associations, users and roles, every product and order |

## Detail

### Released

| Version | Tickets |
|---|---|
| v0.1.0 | #3 conception · #4 GitLab mirror · #5 Docker Compose · #6 migrations and seeds · #7 auth · #8 products · #9 orders |
| v0.2.0 | #31 CI · #11 layout, router, API client · #13 catalog · #14 product details · #15 cart · #12 login and register · #16 checkout · #17 my orders · #18 admin |
| v0.3.0 | #10 health and metrics endpoints · #23 Prometheus, alerts and Grafana dashboard |

### v0.4.0 — Design system (#69) 🟡

Our own components on the design tokens of `main.css`, no UI library (decision D14).

| Ticket | P | Content |
|---|---|---|
| #70 | P1 | Identity: logo, palette, typography, dark mode tokens |
| #71 | P1 | Component kit: Button, Input, Card, Badge, Modal, Toast, Table, Skeleton |
| #72 | P1 | Mobile layout (burger menu) and home page |

### v0.5.0 — Associations and roles (#73)

| Ticket | P | Content |
|---|---|---|
| #74 | P1 | Migration: `associations`, `MANAGER` role, `associationId` on users, products and orders; seeds |
| #75 | P1 | Ownership guard: a manager only manages their own association |
| #76 | P1 | Checkout split into one order per association |
| #77 | P1 | Statuses `CONFIRMED → READY → PICKED_UP`, cancellation by the customer (stock given back) |
| #78 | P1 | Admin: associations, users and roles |

### v0.6.0 — Manager space (#79)

| Ticket | P | Content |
|---|---|---|
| #80 | P1 | Products of my association |
| #81 | P1 | Orders of my association, status changes |
| #82 | P2 | Product image upload (Docker volume served by Nginx) |
| #83 | P2 | Low stock alert, CSV export |
| #84 | P3 | Statistics of my association |

### v0.7.0 — Customer side (#85)

| Ticket | P | Content |
|---|---|---|
| #86 | P1 | Search, sort, filter by association, pagination |
| #87 | P2 | Profile (name, password) |
| #88 | P3 | Favorites |
| #89 | P3 | Invoice PDF |
| #90 | P3 | Dark mode switch |

### v0.8.0 — Admin dashboard and DevOps (#91)

| Ticket | P | Content |
|---|---|---|
| #93 | P1 | Swagger (`/api/docs`) |
| #94 | P1 | Rate limiting on login and register |
| #92 | P2 | Global dashboard, reactivation of removed products |
| #95 | P2 | Structured JSON logs |
| #19 | P2 | Backend tests: `AuthService`, `JwtAuthGuard`, integration tests on MySQL |
| #21 | P2 | End-to-end tests (Cypress) on the Docker stack |
| #33 | P2 | CD: images published on GitHub Container Registry on each release |
| #96 | P3 | Staging environment |

### v1.0.0 — Delivery 🎯

| Ticket | P | Content |
|---|---|---|
| #24 | P1 | README and architecture documentation |
| #25 | P1 | Slides and live demo |
| #97 | P2 | Final UI polish |

## How the CI grows

The pipeline is extended in the same pull request as the code it checks. Every pull request
ships its own unit tests (backend Jest, frontend Vitest).

| Version | Added to the CI |
|---|---|
| v0.2.0 | Backend, frontend, migrations, Docker build + Trivy + smoke tests, dependency audit, GitLab report |
| v0.3.0 | Smoke tests of `/api/health`, `/api/metrics`, Prometheus scraping and the Grafana dashboard |
| v0.5.0 | Migration of the associations checked up and down |
| v0.8.0 | Integration tests (MySQL service), e2e Cypress job, release workflow publishing the images |

## Working conventions

- **One branch per ticket**, created from an up-to-date `main`: `feature/…`, `fix/…`, `ci/…`, `docs/…`.
- **Small commits**, one logical step each, using [Conventional Commits](https://www.conventionalcommits.org)
  (`feat`, `fix`, `test`, `docs`, `ci`, `build`, `refactor`, `style`, `chore`).
- **Pull request title** in the same format; description with `Closes #N` (or `Part of #N`).
- **Merge only when every CI check is green**, with "Create a merge commit" to keep the commit history.
- **Release** when a version goal is reached: annotated tag `git tag -a vX.Y.Z`, `git push origin vX.Y.Z`,
  then a GitHub Release (marked *pre-release* before v1.0.0).
