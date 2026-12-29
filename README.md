# Mini E-Commerce

[![CI](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/actions/workflows/ci.yml/badge.svg)](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/actions/workflows/ci.yml)

E-commerce app for university associations (DevOps project, UPPA).

## Stack
- Backend: NestJS
- Frontend: Vue.js
- Database: MySQL
- Docker / Docker Compose

## Structure
- `frontend/` Vue.js app
- `backend/` NestJS API
- `db/` migrations and seeds
- `docker/` Docker configuration
- `docs/` documentation ([roadmap](docs/roadmap.md), [conception](docs/conception/README.md))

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

Stop with `Ctrl+C`, or `docker compose down`. Add `-v` to also delete the database volume.

The database and the photos are backed up every day by the `backup` service; how to
restore one is in the [runbook](docs/runbook.md).

### Run in development mode (hot reload)

Requirements: Node.js **24.9 or later** (the backend tests need it, see D10).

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

## Authentication

Every route is described, with its body and its errors, in the generated documentation:
**http://localhost:3000/api/docs** (Swagger UI, "Try it out" to call it; the OpenAPI document is on
`/api/docs/openapi.json`). Click "Authorize" and paste the `accessToken` of a login to call the protected routes.

The API uses **JWT** (JSON Web Tokens). Log in to get a token, then send it in the
`Authorization: Bearer <token>` header. Tokens expire after `JWT_EXPIRES_IN` seconds (1 hour by default).

| Method | Endpoint | Access | Result |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Creates a `CUSTOMER` account, returns `{ accessToken, user }` |
| POST | `/api/auth/login` | Public | Returns `{ accessToken, user }` |
| GET | `/api/auth/me` | Logged in | The current user |

- **Every route requires a valid token by default**; public routes are marked `@Public()`.
- Admin-only routes are marked `@Roles(UserRole.ADMIN)`: a logged-in customer gets `403`.
- Admins are never created through `register`: the seeded admin account is the way in.
- `JWT_SECRET` must be a long random string (`.env` / `backend/.env`), for example:
  `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`

Quick test (PowerShell):

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/auth/login `
  -ContentType 'application/json' -Body '{"email":"admin@mini-ecommerce.local","password":"<SEED_ADMIN_PASSWORD>"}'
Invoke-RestMethod -Uri http://localhost:3000/api/auth/me -Headers @{ Authorization = "Bearer $($login.accessToken)" }
```

## Products API

| Method | Endpoint | Access | Result |
|---|---|---|---|
| GET | `/api/products` | Public | Active products, sorted by name |
| GET | `/api/products/:id` | Public | One active product (`404` if unknown or deactivated) |
| GET | `/api/categories` | Public | Categories with their number of products on sale; filter with `/api/products?category=<slug>` |
| POST | `/api/products` | Admin | Creates a product → `201` |
| PATCH | `/api/products/:id` | Admin | Updates only the fields sent → `200` |
| DELETE | `/api/products/:id` | Admin | **Deactivates** the product → `204` |

- Body of `POST`: `name`, `price` (≥ 0, 2 decimals max), `stock` (integer ≥ 0), optional `description`, `imageUrl`
  and `categoryId`.
  Unknown fields are rejected with `400`.
- `DELETE` is a **soft delete** (`is_active = false`): the product disappears from the catalog but
  past orders keep it. `PATCH { "isActive": true }` brings it back.
- Public responses only contain `id`, `name`, `description`, `price`, `stock`, `imageUrl`;
  admin responses also include `isActive`, `createdAt` and `updatedAt`.


## Orders API

| Method | Endpoint | Access | Result |
|---|---|---|---|
| POST | `/api/orders` | Customer | Simulated checkout → `201` order |
| GET | `/api/orders/me` | Customer | My orders, newest first |
| GET | `/api/orders` | Admin | All orders with their customer, newest first |

Body of `POST /api/orders` — the content of the local cart, nothing else:

```json
{ "items": [ { "productId": 1, "quantity": 2 }, { "productId": 3, "quantity": 1 } ] }
```

How the checkout works (one database transaction, all or nothing):

1. The product rows are locked (`SELECT ... FOR UPDATE`), so two customers can't buy the last item at once.
2. Prices are read from the database; a `price` sent by the client is rejected with `400`.
3. Not enough stock → `409`; unknown or deactivated product → `404`. The whole order is refused and nothing changes.
4. Otherwise the stock is decreased, each line keeps the price paid, and the order is `CONFIRMED`
   straight away (simulated payment: no card data is ever sent).

The same product sent twice is merged into one line. Totals are computed in cents.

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
              ├─► Docker     Changes → Build, Trivy scan, smoke tests
              ├─► Audit      npm audit │ Dependency review │ Secret scan │ PR title
              └─► CI ─────── CI OK: waits for the five above ──► report to GitLab
```

| Workflow | Jobs |
|---|---|
| [Backend](.github/workflows/backend.yml) | Lint and formatting · unit tests with a coverage threshold · build (NestJS + `/db`) |
| [Frontend](.github/workflows/frontend.yml) | Lint, formatting and type-check · unit tests (Vitest) · build |
| [Database](.github/workflows/database.yml) | Three jobs, each on its own MySQL: migrations (schema matches the entities, `down()` works, seeds idempotent) · API integration tests · backup and restore |
| [Docker](.github/workflows/docker.yml) | The two images built once (layer cache), then in parallel on these same images: a Trivy scan per image; the whole stack with its smoke tests (13 named steps, one script each in [`scripts/ci/smoke/`](scripts/ci/smoke)); the e2e tests in a real browser (Cypress, with axe); and Lighthouse with minimum scores |
| [Audit](.github/workflows/audit.yml) | `npm audit` of the production dependencies · Dependency Review (no new dependency with a HIGH or CRITICAL vulnerability) · gitleaks on the whole history · shellcheck of every shell script · PR title in the Conventional Commits format |
| [Load test](.github/workflows/load-test.yml) | By hand only: the stack and k6 (catalog, login, checkout), with the goals of #110 |
| [CI](.github/workflows/ci.yml) | **CI OK**, the only check required by the branch ruleset: waits until the five workflows have finished for the commit, green only if all five are; then reports every result to GitLab |

Speed (D16, D30):
- the five workflows run in parallel; inside each one, the jobs run in parallel too;
- on a pull request, a workflow whose files did not change skips its jobs (and still succeeds):
  a frontend-only PR does not build the backend, a docs-only PR builds nothing;
- a new push cancels the runs of the same branch that became useless;
- npm packages and Docker layers are cached between runs;
- pull requests are merged with GitHub auto-merge, as soon as `CI OK` is green.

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
  to GitHub Container Registry (`ghcr.io/nawfalrazouk7/mini-ecommerce-backend:0.8.0`, also `0.8` and
  `latest`), with an SBOM and their provenance. `docker-compose.release.yml` runs them instead of
  building ([runbook](docs/runbook.md#run-a-release)).
- **Mirror** ([`mirror.yml`](.github/workflows/mirror.yml)): every push to GitHub is replicated to GitLab.
  GitHub is the source of truth: never push to GitLab directly.
- **Dependency updates** ([`dependabot.yml`](.github/dependabot.yml), #157): every Monday morning, Dependabot
  opens one grouped PR per ecosystem (npm backend and frontend, Dockerfile base images, images of
  `docker-compose.yml`, GitHub Actions) for the minor and patch updates of releases at least 7 days old;
  security updates come at once, a major update gets its own PR. The minor and patch PRs are merged by
  themselves once `CI OK` is green ([`dependabot-auto-merge.yml`](.github/workflows/dependabot-auto-merge.yml));
  a major update waits for a review.

## Contributing

- **Issues**: a bug report or a feature request, through the forms of the
  [issue chooser](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/new/choose)
  ([`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE)). A bug report asks for the steps from a fresh
  `docker compose up` and, for an API error, the `X-Request-Id` of the answer.
- **Pull requests**: one branch per issue (or a few small ones), several commits in the
  Conventional Commits format, and the [template](.github/pull_request_template.md): what and why,
  the issue it closes, how it was tested. The title is checked by the CI; the PR is merged by
  auto-merge once `CI OK` is green, as a merge commit whose body is not the title of the PR
  (otherwise release-please lists the title in the changelog next to the commits, D43):

  ```bash
  gh pr merge --auto --merge --delete-branch --body "Merged with its commits, listed one by one in the changelog"
  ```
- **Security**: never in a public issue, see [SECURITY.md](SECURITY.md).

