# Roadmap

Single reference for the project plan. Updated in the same pull request as the work it describes.

Versions follow [Semantic Versioning](https://semver.org): `0.x.y` while the project is in
development, **`1.0.0` for the delivered version**. Each version gets a Git tag and a GitHub Release.

## Versions

| Version | Goal | Tickets | Status |
|---|---|---|---|
| **v0.1.0** | Backend MVP: database, auth, products, orders | #3 – #9 | ✅ Released |
| **v0.2.0** | CI pipeline + frontend MVP | #31 (CI), #11 – #18 | 🟡 CI done, frontend in progress |
| **v0.3.0** | Tests: auth unit tests, backend integration tests, frontend unit tests, e2e | #19, #20, #21 | ⏳ |
| **v0.4.0** | Monitoring: `/health`, `/metrics`, Prometheus, Grafana | #10, #23 | ⏳ |
| **v0.5.0** | Continuous delivery: Docker images published on each release | #33 | ⏳ |
| **v1.0.0** | Final documentation and presentation — **delivered version** | #24, #25 | 🎯 |
| v1.1.0+ | Extra features (categories, search, order cancellation...) | — | Bonus |

Rule: the must-have features and the DevOps deliverables come first; extra features only after v1.0.0.

## Detail

### v0.1.0 — Backend MVP ✅

| Ticket | Content |
|---|---|
| #3 | Conception: use cases, user stories, data model, API contract ([docs/conception](conception/README.md)) |
| #4 | GitHub → GitLab mirror |
| #5 | Docker Compose: MySQL, NestJS, Vue + Nginx |
| #6 | TypeORM, migrations, idempotent seeds |
| #7 | Auth: register, login, JWT, roles; routes protected by default |
| #8 | Products: public catalog, admin CRUD, soft delete |
| #9 | Orders: transactional checkout, order history |

### v0.2.0 — CI + frontend MVP 🟡

CI (#31, done): see [README, "Continuous integration"](../README.md#continuous-integration).

Frontend, in the order of a customer's journey:

| Order | Ticket | Content | User stories |
|---|---|---|---|
| 1 | #11 | Layout, router, API client (JWT), route guards | — |
| 2 | #13 | Product catalog | US1 |
| 3 | #14 | Product details | US2 |
| 4 | #15 | Local cart (Pinia + localStorage) | US3 |
| 5 | #12 | Register and login | US6, US7 |
| 6 | #16 | Simulated checkout | US4 |
| 7 | #17 | My orders | US8 |
| 8 | #18 | Admin: products and orders | US5, US9 |

### v0.3.0 — Tests ⏳

| Ticket | Content |
|---|---|
| #19 | Backend: unit tests for `AuthService` and `JwtAuthGuard`; integration tests on a real MySQL (supertest) |
| #20 | Frontend: unit tests of the stores and components (Vitest) |
| #21 | End-to-end tests on the Docker stack (Cypress): browse → cart → checkout, admin |

### v0.4.0 — Monitoring ⏳

| Ticket | Content |
|---|---|
| #10 | `GET /api/health` and `GET /api/metrics` (Prometheus format) |
| #23 | Prometheus and Grafana in Docker Compose, with a dashboard |

### v0.5.0 — Continuous delivery ⏳

| Ticket | Content |
|---|---|
| #33 | On each release tag, build and publish the images to GitHub Container Registry, tagged with the version |

### v1.0.0 — Delivery 🎯

| Ticket | Content |
|---|---|
| #24 | README and architecture documentation, final pass |
| #25 | Slides and live demo |

## How the CI grows

The pipeline is extended in the same pull request as the code it checks.

| Version | Added to the CI |
|---|---|
| v0.2.0 | Backend, frontend, migrations, Docker build + Trivy + smoke tests, dependency audit, GitLab report |
| v0.3.0 | Backend integration tests (MySQL service), e2e Cypress job on the Docker stack, higher coverage threshold |
| v0.4.0 | Smoke tests also check `/api/health` and `/api/metrics` |
| v0.5.0 | Release workflow publishing the images (CD) |

## Working conventions

- **One branch per ticket**, created from an up-to-date `main`: `feature/…`, `fix/…`, `ci/…`, `docs/…`.
- **Small commits**, one logical step each, using [Conventional Commits](https://www.conventionalcommits.org)
  (`feat`, `fix`, `test`, `docs`, `ci`, `build`, `refactor`, `style`, `chore`).
- **Pull request title** in the same format; description with `Closes #N` (or `Part of #N`).
- **Merge only when every CI check is green**, with "Create a merge commit" to keep the commit history.
- **Release** when a version goal is reached: annotated tag `git tag -a vX.Y.Z`, `git push origin vX.Y.Z`,
  then a GitHub Release (marked *pre-release* before v1.0.0).
