# Roadmap

Single reference for the project plan. Updated in the same pull request as the work it describes.

Versions follow [Semantic Versioning](https://semver.org): `0.x.y` while the project was in
development, **`1.0.0` for the delivered version**. Each version is a GitHub milestone, then a Git
tag and a GitHub Release; since 1.0.0 the releases are made by release-please (D43), with the
[changelog](../CHANGELOG.md).

## Versions

| Version | Goal | Epic | Released |
|---|---|---|---|
| **v0.1.0** | Backend MVP: database, auth, products, orders | #3 – #9 | ✅ 2026-11-18 |
| **v0.2.0** | CI pipeline and frontend MVP | #31, #11 – #18 | ✅ 2026-12-18 |
| **v0.3.0** | Monitoring: health, metrics, Prometheus, Grafana | #10, #23 | ✅ 2026-12-18 |
| **v0.4.0** | Design system: identity, component kit, mobile layout, home page | #69 | ✅ 2026-12-20 |
| **v0.5.0** | Associations and roles: `MANAGER`, ownership, one order per association, statuses | #73 | ✅ 2026-12-22 |
| **v0.6.0** | Manager space, simulated payment, invoice, faster CI | #79 | ✅ 2026-12-22 |
| **v0.7.0** | Shop: photos, variants, search and filters, emails, pickup QR, GDPR | #85 | ✅ 2026-12-23 |
| **v0.8.0** | DevOps: Swagger, rate limit, logs, backups, integration tests, security, CD | #91 | ✅ 2026-12-23 |
| **v0.9.0** | CI and tooling: CI v2, Dependabot, templates, Cypress e2e | | ✅ 2026-12-23 |
| **v0.10.0** | Features: categories, profile, password reset, dashboards, tickets, favorites, stock alerts | #79, #85 | ✅ 2026-12-29 |
| **v1.0.0** | Quality and delivery: accessibility, Lighthouse, load test, releases, documentation, presentation | #91 | 🎯 |

Out of scope: real payment (the checkout stays simulated), real-time chat, translations.
Backlog after v1.0.0: #96 staging environment.

## Roles

| Role | Who | Can |
|---|---|---|
| Visitor | Anyone | Browse the catalog, fill a local cart |
| `CUSTOMER` | Student | + Order and pay, follow and cancel orders, tickets, favorites, back-in-stock alerts, profile |
| `MANAGER` | Member of an association (one association) | Products, orders and dashboard of **their** association |
| `ADMIN` | Platform | Associations, users and roles, every product and order, dashboard of the platform |

The detail of each permission is in [8. Architecture](conception/08-architecture.md#4-roles-and-permissions).

## Tickets of each version

| Version | Tickets |
|---|---|
| v0.1.0 | #3 conception · #4 GitLab mirror · #5 Docker Compose · #6 migrations and seeds · #7 auth · #8 products · #9 orders |
| v0.2.0 | #31 CI · #11 layout, router, API client · #13 catalog · #14 product details · #15 cart · #12 login and register · #16 checkout · #17 my orders · #18 admin |
| v0.3.0 | #10 health and metrics endpoints · #23 Prometheus, alerts and Grafana dashboard |
| v0.4.0 | #70 identity · #71 component kit · #72 mobile layout and home page |
| v0.5.0 | #74 associations, `MANAGER` role · #75 ownership guard · #76 one order per association · #77 statuses and cancellation · #78 admin of associations, users and roles |
| v0.6.0 | #80 products of my association · #81 orders of my association · #89 invoice PDF · #120 simulated payment · #107 faster CI · #97 UI polish |
| v0.7.0 | #82 product photos · #83 low stock and CSV · #86 search, sort, filters, pages · #90 dark mode · #112 emails (Mailpit) · #118 sizes and colours · #119 pickup QR code · #121 association pages · #124 GDPR export and delete |
| v0.8.0 | #93 Swagger · #94 rate limit · #95 JSON logs · #108 backups and restore test · #109 integration tests on MySQL · #19 backend tests · #111 security hardening · #33 CD to GHCR |
| v0.9.0 | #156 CI v2 · #157 Dependabot and auto-merge · #116 issue and PR templates · #21 Cypress e2e |
| v0.10.0 | #122 categories · #87 profile · #113 password reset · #92 admin dashboard · #84 manager dashboard · #123 event tickets · #88 favorites · #125 back-in-stock alert |
| v1.0.0 | #114 axe and Lighthouse · #191 images built once · #110 k6 load test · #115 release-please · #117 C4 and runbook · #24 README and architecture · #25 presentation |

## How the CI grew

The pipeline is extended in the same pull request as the code it checks. Every pull request
ships its own unit tests (backend Jest, frontend Vitest).

| Version | Added to the CI |
|---|---|
| v0.2.0 | Backend, frontend, migrations, Docker build, Trivy and smoke tests, dependency audit, GitLab report |
| v0.3.0 | Smoke tests of `/api/health`, `/api/metrics`, Prometheus and the Grafana dashboard |
| v0.5.0 | Migrations checked up and down |
| v0.6.0 | Only what changed runs, one required check (D16) |
| v0.8.0 | Integration tests on MySQL, backup and restore test, gitleaks, CodeQL, images published on release |
| v0.9.0 | One workflow per part and `CI OK` (D30), run summaries, Dependabot, Cypress e2e |
| v1.0.0 | axe and Lighthouse, images built once (D41), load test by hand (D42), release-please (D43) |

## Working conventions

- **One branch per ticket** (or a few small ones), created from an up-to-date `main`:
  `feat/…`, `fix/…`, `ci/…`, `docs/…`, `test/…`.
- **Small commits**, one logical step each, in [Conventional Commits](https://www.conventionalcommits.org)
  (`feat`, `fix`, `test`, `docs`, `ci`, `build`, `refactor`, `style`, `chore`): they make the version
  and the changelog.
- **Pull request title** in the same format; description with `Closes #N` (or `Refs #N`).
- **Merge only when `CI OK` is green**, as a merge commit to keep the steps, with another body
  than the title (`gh pr merge --merge --body "..."`, D43).
- **Release** when the milestone has no open issue: merge the release pull request of
  release-please ([runbook](runbook.md#releases-33-115)).
