# Mini E-Commerce

[![CI](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/actions/workflows/ci.yml/badge.svg)](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/NawfalRAZOUK7/Mini-E-Commerce)](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Online shop of the university associations of a campus (DevOps project, M1, UPPA): each
association sells its products and tickets, students order and pay online (simulated payment),
then pick up their order on the campus with a code.

## Features

| Role | Can |
|---|---|
| **Visitor** | Browse the catalog (search, sort, filters by association and category, pages), the products with their sizes and colours, the event tickets, the pages of the associations; fill a cart kept in the browser; register |
| **Customer** | Everything above, plus: pay with a test card, one order per association; follow the orders (confirmed, ready, picked up), cancel one before it is ready, download its invoice (PDF); show the pickup code or the ticket (QR code); favorites; an email when a product is back in stock; profile and password; forgotten password by email; download my data, delete my account (GDPR) |
| **Association manager** | The products of **their** association: create, edit, photo, variants with their own stock, tickets, remove and bring back; its orders: prepare, hand over with the pickup code, CSV export; the dashboard of the association (revenue, orders, best sellers, low stock) |
| **Administrator** | Every product and order; the associations; the users and their roles; the dashboard of the platform |

The emails (order ready, forgotten password, back in stock) are caught by Mailpit: nothing
reaches a real inbox. The user stories and the business rules are in
[docs/conception](docs/conception/README.md).

## Stack

| Part | Technology |
|---|---|
| Frontend | Vue 3, TypeScript, Pinia, Vite; served by Nginx |
| Backend | NestJS 12, TypeScript, TypeORM, JWT; Node 26 |
| Database | MySQL 8.4 LTS, migrations and seeds in `db/` |
| Tests | Jest and supertest (backend), Vitest (frontend), Cypress and axe (e2e), Lighthouse CI, k6 (load) |
| Run | Docker Compose: frontend, backend, db, backup, Prometheus, Grafana, Mailpit; k6 on demand |
| CI/CD | GitHub Actions, Trivy, CodeQL, gitleaks, Dependabot, release-please, GitHub Container Registry; mirror on GitLab |

Architecture (C4 diagrams, roles, CI/CD, monitoring): [docs/conception/08-architecture.md](docs/conception/08-architecture.md).

## Structure

| Folder | Content |
|---|---|
| `frontend/` | Vue app, its unit tests and the Cypress e2e tests |
| `backend/` | NestJS API, its unit and integration tests |
| `db/` | Migrations and seeds |
| `docker/` | Nginx, Prometheus (with its alerts), Grafana (dashboards), backup scripts |
| `scripts/ci/` | Smoke tests and scripts of the CI |
| `tools/` | Lighthouse CI and the k6 load test |
| `docs/` | [Documentation](docs/README.md): conception, runbook, roadmap |

## Getting started

### Run everything with Docker

Requirements: Docker Desktop (Docker Compose v2+).

```bash
cp .env.example .env        # then change the passwords in .env
docker compose up --build
```

On start-up the backend container applies the pending migrations, runs the seeds
(when `SEED_ON_START=true`, the default) and then starts the API, so the app comes
up with a ready database: 6 associations, 1 admin account, 1 manager account
(association "BDE Sciences") and 10 sample products.

**Demo accounts**, from your `.env`:

- admin: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (default email `admin@mini-ecommerce.local`)
- manager: `SEED_MANAGER_EMAIL` / `SEED_MANAGER_PASSWORD` (default email `manager@mini-ecommerce.local`)

| Service | URL |
|---|---|
| Frontend | http://localhost:8081 |
| Backend API | http://localhost:3000/api |
| API documentation (Swagger) | http://localhost:3000/api/docs |
| MySQL | localhost:3307 (user and password from `.env`) |
| Grafana (`GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`) | http://localhost:3001 |
| Prometheus | http://localhost:9090 |
| Mailpit (the emails of the shop) | http://localhost:8025 |

Stop with `Ctrl+C`, or `docker compose down`. Add `-v` to also delete the database volume.

The database and the photos are backed up every day by the `backup` service; how to
restore one is in the [runbook](docs/runbook.md).

### Run in development mode (hot reload)

Requirements: Node.js **26**, the version of [`.node-version`](.node-version) and of the images
(24.9 at least: the backend tests need it, see D10).

```bash
docker compose up -d db     # only MySQL, on localhost:3307

cd backend
cp .env.example .env        # DB_* settings for localhost:3307
npm install
npm run migration:run       # create / update the tables
npm run seed                # admin account + sample products
npm run start:dev           # http://localhost:3000/api

cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to the backend)
```

## Configuration

Docker Compose reads `.env` (copy of [`.env.example`](.env.example), never committed). The
compose file refuses to start without the four secrets.

| Variable | Default | Use |
|---|---|---|
| `DB_PASSWORD`, `DB_ROOT_PASSWORD` | required | MySQL passwords (`DB_NAME`, `DB_USER`: `mini_ecommerce`, `app`) |
| `JWT_SECRET` | required | Secret that signs the tokens: a long random string |
| `GRAFANA_ADMIN_PASSWORD` | required | Password of Grafana (`GRAFANA_ADMIN_USER`: `admin`) |
| `JWT_EXPIRES_IN` | `3600` | Life of a token, in seconds |
| `FRONTEND_PORT`, `BACKEND_PORT`, `DB_PORT` | `8081`, `3000`, `3307` | Ports on the machine |
| `PROMETHEUS_PORT`, `GRAFANA_PORT`, `MAILPIT_PORT` | `9090`, `3001`, `8025` | Ports of the tools |
| `CORS_ORIGINS` | the shop and Vite | Origins allowed to call the API from a browser |
| `AUTH_RATE_LIMIT`, `AUTH_RATE_TTL` | `10`, `60` | Logins and registrations per IP per window (seconds) |
| `LOG_FORMAT` | `json` | `json` (one line per log and request) or `text` |
| `SEED_ON_START` | `true` | Seeds when the backend starts (idempotent) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | `admin@mini-ecommerce.local` | The admin account of the seeds |
| `SEED_MANAGER_EMAIL`, `SEED_MANAGER_PASSWORD` | `manager@mini-ecommerce.local` | The demo manager (BDE Sciences) |
| `MAIL_FROM` | `Mini E-Commerce <no-reply@...>` | Sender of the emails |
| `APP_URL` | `http://localhost:8081` | Address of the shop in the links of the emails |
| `BACKUP_INTERVAL`, `BACKUP_KEEP_DAYS` | `86400`, `7` | One backup a day, kept 7 days |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET` | empty | NestJS Observe, optional |
| `K6_VUS` | `20` | Visitors of the load test |

`backend/.env.example` has the same variables for the development mode (database on localhost:3307).

## Database

Migrations and seeds live in [`db/`](db/) and are compiled with the backend
(`backend/dist/db`). Run these from `backend/`:

| Command | What it does |
|---|---|
| `npm run migration:generate -- ../db/migrations/<Name>` | Creates a migration from the difference between the entities and the database |
| `npm run migration:run` | Applies the pending migrations |
| `npm run migration:revert` | Rolls back the last applied migration |
| `npm run migration:show` | Lists migrations (`[X]` = applied) |
| `npm run seed` | Inserts the admin account and sample products (idempotent: safe to run again) |

Workflow to change the schema: edit an entity in `backend/src/**/*.entity.ts`, then
`migration:generate`, review the generated file, `migration:run`, and commit both.
`synchronize` is disabled: the schema only changes through migrations.

## API

Every route is described, with its body, its answers and its errors, in the generated
documentation: **http://localhost:3000/api/docs** (Swagger UI; "Authorize" with the
`accessToken` of a login, then "Try it out"). The OpenAPI document is on
`/api/docs/openapi.json`, and the contract by use case in
[docs/conception/06-api-contract.md](docs/conception/06-api-contract.md).

- **JWT**: `POST /api/auth/login` returns `{ accessToken, user }`; send the token in
  `Authorization: Bearer <token>`. It ends after `JWT_EXPIRES_IN` seconds, or when the password
  changes.
- **Every route is protected by default**; the public ones are marked `@Public()`, the others
  `@Roles(...)`. A manager only reaches the products and the orders of their association (403).
- Admins and managers are never created by `register`: the seeded accounts are the way in.
- The checkout is one transaction: the products are locked, the prices read from the database,
  one order per association, the stock decreased; not enough stock gives `409` and changes
  nothing. The card is checked and turned into a token by the frontend: no card number reaches
  the backend (D17).

Quick test (PowerShell):

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/auth/login `
  -ContentType 'application/json' -Body '{"email":"admin@mini-ecommerce.local","password":"<SEED_ADMIN_PASSWORD>"}'
Invoke-RestMethod -Uri http://localhost:3000/api/auth/me -Headers @{ Authorization = "Bearer $($login.accessToken)" }
```

## Tests

```bash
cd backend
npm test          # unit tests (Jest), no database needed
npm run test:e2e  # integration tests: the whole API on a real MySQL (supertest)
```

The integration tests (`backend/test/`) need a migrated and seeded database, for example the
one of Docker Compose (`docker compose up -d db`, then `npm run migration:run` and `npm run seed`
with the `.env` of `backend/`). They create their own customers and orders, so they can run
again on the same database. The CI runs them on a throwaway MySQL (job "Database").

End-to-end tests (`frontend/cypress/e2e/`, #21): a real browser uses the whole stack of Docker
Compose like a visitor, a customer or a manager would: finding a product, its association and
its category; signing up and paying for a hoodie in size M; a declined card that keeps the cart;
the pickup of an order with its code; a new product with a size; a ticket for the gala; the
dashboard of a manager; the profile, a forgotten password (the link read in Mailpit), the
favorites and a back-in-stock email; the pages closed to each role; the GDPR export and deletion.
Each test creates its own data through the API, so they run in any order, and again on the same
database.

Accessibility (#114): `accessibility.cy.ts` runs axe-core (`cy.checkA11y()`, WCAG 2.1 A and AA)
on the main pages of a visitor, a customer and a manager, in light and in dark mode; a serious or
critical problem fails the test. Lighthouse CI ([`tools/lighthouse/`](tools/lighthouse)) measures
the home page and the catalog, 3 runs each, and fails below 80 in performance, 95 in
accessibility, 90 in best practices and 90 in SEO:

```bash
docker compose up -d
cd tools/lighthouse && npm ci && npm run lighthouse   # reports in .lighthouseci/reports
```

```bash
docker compose up -d           # the stack, with SEED_MANAGER_PASSWORD from .env
cd frontend
npx cypress run --e2e --env managerPassword=<SEED_MANAGER_PASSWORD of .env>
npm run test:e2e:open          # the same in the Cypress window, test by test
```

The CI runs them in the job "E2E tests (Cypress)" of the Docker workflow, with the table of the
scenarios in the summary of the run and the screenshots of a failed test kept as an artifact.

Load test (#110): [`tools/k6/shop.js`](tools/k6/shop.js) sends visitors who browse the
catalog (up to 20 at the same time) and customers who log in and pay (2 checkouts a second),
through Nginx, for 2 minutes. It fails if the p95 of the requests is over 500 ms, more than 1 %
of them fail, or more than 1 % of the checks fail. On a computer, the metrics go to Prometheus
and fill the **Load test (k6)** dashboard of Grafana (http://localhost:3001):

```bash
docker compose up -d
docker compose --profile load run --rm k6        # K6_VUS=50 for more visitors
```

In the CI it runs only by hand (Actions > Load test > Run workflow), with the table of the
results in the summary of the run.

Same checks as the CI, to run before pushing:

```bash
cd backend  && npm run lint && npm run format:check && npm run test:cov && npm run build
cd frontend && npm run lint:check && npm run format:check && npm run type-check && npm run test:unit -- --run
```

## Continuous integration

GitHub Actions runs on every pull request to `main` and every push to `main`. Each part is its
own workflow, with its own runs and history, and all of them start at the same time (#156):

```
pull request ─┬─► Backend    Changes → Quality │ Unit tests │ Build
              ├─► Frontend   Changes → Quality │ Unit tests │ Build
              ├─► Database   Changes → Migrations │ Integration tests │ Backup and restore
              ├─► Docker     Changes → Build → Trivy scan │ Smoke tests │ E2E (Cypress) │ Lighthouse
              ├─► Audit      npm audit │ Dependency review │ Secret scan │ shellcheck │ PR title
              └─► CI ─────── CI OK: waits for the five above ──► report to GitLab
```

| Workflow | Jobs |
|---|---|
| [Backend](.github/workflows/backend.yml) | Lint and formatting · unit tests with a coverage threshold · build (NestJS + `/db`) |
| [Frontend](.github/workflows/frontend.yml) | Lint, formatting and type-check · unit tests (Vitest) · build |
| [Database](.github/workflows/database.yml) | Three jobs, each on its own MySQL: migrations (schema matches the entities, `down()` works, seeds idempotent) · API integration tests · backup and restore |
| [Docker](.github/workflows/docker.yml) | The two images built once (layer cache), then in parallel on these same images: a Trivy scan per image; the whole stack with its smoke tests (13 named steps, one script each in [`scripts/ci/smoke/`](scripts/ci/smoke)); the e2e tests in a real browser (Cypress, with axe); and Lighthouse with minimum scores |
| [Audit](.github/workflows/audit.yml) | `npm audit` of the production dependencies · Dependency Review (no new dependency with a HIGH or CRITICAL vulnerability) · gitleaks on the whole history · shellcheck of every shell script · PR title in the Conventional Commits format · actionlint and zizmor on the workflows and actions, when one changes |
| [Load test](.github/workflows/load-test.yml) | By hand only: the stack and k6 (catalog, login, checkout), with the goals of #110 |
| [PR labels](.github/workflows/pr-labels.yml) | Labels each pull request from the folders it changes (`backend`, `frontend`, `ci`, `docs`…, [`labeler.yml`](.github/labeler.yml)) and its size (`size/XS` to `size/XL`) |
| [Update branches](.github/workflows/update-branches.yml) | After each push to `main`: brings up to date the pull requests that wait for their auto-merge, since the ruleset requires an up to date branch (D44) |
| [CI](.github/workflows/ci.yml) | **CI OK**, the only check required by the branch ruleset: waits until the five workflows have finished for the commit, green only if all five are; then reports every result to GitLab |

Speed (D16, D30):
- the five workflows run in parallel; inside each one, the jobs run in parallel too;
- on a pull request, a workflow whose files did not change skips its jobs (and still succeeds):
  a frontend-only PR does not build the backend, a docs-only PR builds nothing;
- a new push cancels the runs of the same branch that became useless;
- npm packages and Docker layers are cached between runs;
- pull requests are merged with GitHub auto-merge, as soon as `CI OK` is green on a branch up to
  date with `main`; "Update branches" updates them after each merge (D44).

What failed, without reading the logs: the summary of each run (its first page) shows
- the tests of the backend, the frontend and the API integration tests: totals, failed tests with their error, every test file, and the backend coverage per folder;
- the Trivy report of each image: HIGH and CRITICAL counts, and the CRITICAL vulnerabilities that have a fix;
- the 13 smoke test steps: passed, failed or not run;
- the row counts of the backup and restore test;
- for CI OK: the five workflows with their result and a link to each.

Trivy is a pinned version installed from its GitHub release and checked against its SHA-256
([`trivy-scan`](.github/actions/trivy-scan/action.yml)), not `latest` (D31).

Repository security settings (Settings, "Advanced Security"): dependency graph, Dependabot alerts
and security updates, secret scanning with push protection (a push that contains a real secret is
refused, on top of gitleaks).

Other automation:
- **Security** ([`security.yml`](.github/workflows/security.yml)): CodeQL analysis of the code and the workflows.
- **Nightly** ([`nightly.yml`](.github/workflows/nightly.yml)): every night the Docker images are rebuilt and
  scanned again with Trivy, so a vulnerability published after the last merge is still found.
- **Release Please** ([`release-please.yml`](.github/workflows/release-please.yml), #115): on every
  push to `main`, one pull request "chore(main): release X.Y.Z" is kept up to date with the next
  version (from the Conventional Commits) and the [`CHANGELOG.md`](CHANGELOG.md). Merging it creates the
  tag and the GitHub release ([runbook](docs/runbook.md#releases-33-115)).
- **Release images** ([`release.yml`](.github/workflows/release.yml)), the CD: when a GitHub release
  is published, the backend and frontend images are built from its tag, scanned with Trivy and pushed
  to GitHub Container Registry (`ghcr.io/nawfalrazouk7/mini-ecommerce-backend:1.0.0`, also `1.0` and
  `latest`), with an SBOM and their provenance. `docker-compose.release.yml` runs them instead of
  building ([runbook](docs/runbook.md#run-a-release)).
- **Mirror** ([`mirror.yml`](.github/workflows/mirror.yml)): every push to GitHub is replicated to GitLab,
  and once a night to catch the merges made by the bots. GitHub is the source of truth: never push
  to GitLab directly.
- **Dependency updates** ([`dependabot.yml`](.github/dependabot.yml), #157): every Monday morning, Dependabot
  opens one grouped PR per ecosystem (npm backend and frontend, Dockerfile base images, images of
  `docker-compose.yml`, GitHub Actions) for the minor and patch updates of releases at least 7 days old;
  security updates come at once, a major update gets its own PR. The minor and patch PRs are merged by
  themselves once `CI OK` is green ([`dependabot-auto-merge.yml`](.github/workflows/dependabot-auto-merge.yml));
  a major update waits for a review.

## Monitoring

- **Grafana** (http://localhost:3001): the dashboard **Mini E-Commerce** (orders, revenue,
  requests per second and per route, p50 and p95, answers by code, memory) and **Load test (k6)**.
- **Prometheus** (http://localhost:9090) scrapes `/api/metrics` and holds three alerts:
  `BackendDown`, `HighErrorRate`, `SlowRequests`. What to do when one fires:
  [runbook](docs/runbook.md#an-alert-fired).
- **Logs**: one JSON line per request with its `X-Request-Id` (`docker compose logs backend`).

## Documentation

| Document | Content |
|---|---|
| [Conception](docs/conception/README.md) | Scope, use cases, user stories, business rules, data model, API contract, pages, architecture (C4), decisions D1 to D43 |
| [Runbook](docs/runbook.md) | Start, stop, update; alerts; logs; backups and restore; load test; releases |
| [Roadmap](docs/roadmap.md) | Versions and their tickets |
| [Changelog](CHANGELOG.md) | What changed in each version, since 1.0.0 |

## Contributing

Issues, branches, commits, pull requests and the merge are described in
[CONTRIBUTING.md](CONTRIBUTING.md); everyone follows the [code of conduct](CODE_OF_CONDUCT.md).
A security problem is never reported in a public issue: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Nawfal RAZOUK. To cite the project, use the "Cite this repository" button
of GitHub, which reads [CITATION.cff](CITATION.cff).
