# 9. Design decisions

Short records of the main choices, so they can be explained during the defense.

### D1 — Customer accounts in addition to admin

- **Context**: the subject only requires admin product management; customer login isn't listed.
- **Decision**: customers have accounts; checkout requires login.
- **Why**: a real shop links orders to a buyer, and it enables order history (US12). It also gives more meaningful tests (auth, roles).
- **Trade-off**: more work than the minimal MVP, so the stories of the subject (US1, US3, US5, US11, US25) are delivered first.

### D2 — Cart stored in the browser

- **Decision**: the cart is kept in Pinia + localStorage, not in the database.
- **Why**: required by the subject ("cart (local only)") and simpler: no cart tables, no sync.
- **Consequence**: the server must re-check prices and stock at checkout (BR3, BR4).

### D3 — Soft delete for products

- **Decision**: `DELETE /products/:id` sets `is_active = false`.
- **Why**: old orders still reference the product; a hard delete would break them.

### D4 — TypeORM with migrations

- **Decision**: TypeORM (`@nestjs/typeorm`), migrations in `db/`, `synchronize` disabled.
- **Why**: the subject requires migrations; TypeORM is the most documented ORM with NestJS and supports MySQL well.

### D5 — JWT authentication

- **Decision**: stateless JWT in the `Authorization` header, bcrypt for passwords, role guard for admin routes.
- **Why**: simple to scale and to test; no server session to store.
- **Implementation**: `@nestjs/jwt` with our own guards instead of Passport (less code for a single strategy, easier to explain). Passwords are hashed with `bcryptjs` (pure JavaScript, no native build on Windows or Alpine). The token carries `sub` (user id), `email` and `role`; it is signed, not encrypted, so it holds nothing secret.
- **Trade-off**: the role is read from the token, so a role change only applies after the token expires (1 hour).

### D6 — Simulated payment

- **Decision**: fake payment form, no card data leaves the browser, orders go straight to `CONFIRMED`.
- **Why**: required by the subject ("simulated checkout") and avoids handling sensitive data.

### D7 — Migrations and seeds in `/db`, compiled with the backend

- **Context**: the expected repository layout puts migrations and seeds in `/db`, but TypeORM migrations are TypeScript that must be compiled and run with the backend's dependencies.
- **Decision**: keep them in `/db`; `db/tsconfig.json` compiles them into `backend/dist/db`, resolving packages from `backend/node_modules`. The backend image is built from the repository root so it contains both `backend/` and `db/`.
- **Why**: follows the expected layout while keeping one build and one image. Entities stay in the backend because the application code uses them.
- **Consequence**: `npm run build` builds both; migrations are applied automatically when the backend container starts.

### D8 — Known vulnerability in a TypeORM dependency (accepted)

- **Context**: `npm audit --omit=dev` reports a high-severity ReDoS in `picomatch` (GHSA-fc5q-39xc-vjpf), pulled in by `typeorm` → `tinyglobby` → `fdir`.
- **Analysis**: picomatch only matches file-path patterns. TypeORM uses it to find migration files from a pattern written in our configuration; no user input ever reaches it, so the flaw is not exploitable here.
- **Decision**: keep `typeorm` 1.x. The proposed fix (`npm audit fix --force`) downgrades to `typeorm` 0.3.x, a major version incompatible with `@nestjs/typeorm` 12, which would break the integration.
- **Follow-up**: update as soon as a `typeorm` release ships a patched `picomatch`; automated dependency scanning in CI will flag it.

### D9 — Routes are protected by default

- **Decision**: `JwtAuthGuard` and `RolesGuard` are registered globally (`APP_GUARD`). Every route needs a valid token unless it is marked `@Public()`; admin routes add `@Roles(UserRole.ADMIN)`.
- **Why**: *secure by default*. With per-route guards, forgetting a decorator silently exposes a private route; here, forgetting `@Public()` only makes a public route answer 401, which is noticed at once.
- **Order**: authentication first (who are you? → 401), then authorization (are you allowed? → 403).

### D10 — Node.js 24.9 or later

- **Context**: NestJS 12 packages are ESM only. Jest 30 loads them from CommonJS tests with `require(esm)`, which it only supports natively from Node 24.9.
- **Decision**: `"engines": { "node": ">=24.9.0" }` in `backend/package.json`. Local development, the CI and the Docker images all use **Node 26** (current LTS), so the three environments match.
- **Consequence**: on Node 22 the app builds and runs, but `npm test` fails with *"Must use import to load ES Module"*.

### D11 — CI on GitHub Actions, results reported to GitLab

- **Context**: the course stack mentions GitLab CI, but the only runner of `git.univ-pau.fr` is *stale* (last contact July 2025), so a `.gitlab-ci.yml` pipeline would stay pending forever.
- **Decision**: the pipeline runs on **GitHub Actions**, where the pull requests are. Its last job publishes every job result to GitLab through the **commit status API**, so each mirrored commit shows an *external* pipeline on GitLab, without any runner.
- **Why**: the code is checked where it is reviewed, and the results stay visible on both platforms.
- **Follow-up**: if a GitLab runner becomes available (or one is registered on a local machine), the same steps can be ported to `.gitlab-ci.yml`.

### D12 — What makes the CI fail

- **Coverage**: threshold set just below the current level (45 % of lines), so it can only go up; raised as tests are added.
- **Vulnerabilities**: only **critical** findings fail the build (`npm audit`) and only **fixable** critical ones in the images (Trivy). High findings are reported on every run but do not block: the known `picomatch` one is analysed and accepted (D8), and a pipeline that is always red ends up ignored.
- **Formatting and lint**: any error fails the build; the checks never modify files (`--check`, no `--fix`).

### D13 — MySQL public key retrieval without TLS

- **Context**: MySQL 8.4 authenticates with `caching_sha2_password`. Without TLS, the first login after a server start needs the server RSA public key. Since 3.26, `mysql2` refuses to fetch it unless `allowPublicKeyRetrieval` is set, because an attacker on the network path could substitute the key.
- **Decision**: the option is driven by `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` and is **off by default**. It is turned on only where MySQL and the backend talk over a private link: the compose network, `localhost` in development, and the CI service container.
- **Follow-up**: a deployment over a real network must use TLS (`ssl` option) instead.

### D14 — Our own component kit, no UI library

- **Context**: the redesign (v0.4.0) needs consistent buttons, forms, cards, modals and notifications.
- **Decision**: small components written in the project (`src/components/ui`), styled only with the design tokens of `main.css`. No Vuetify, PrimeVue or Tailwind.
- **Why**: the pages already use these tokens, so nothing is rewritten; no heavy dependency to update or audit; a look of our own instead of a template; dark mode comes from the tokens alone.
- **Consequence**: each component is tested like the rest of the code.

### D15 — Blue identity and self-hosted fonts

- **Context**: the first identity (campus green, system fonts) looked too plain; the mockups of the redesign (v0.4.0) were validated with a brighter direction.
- **Decision**: electric blue `#2B4BFF` as primary, coral `#FF6B4A` as accent and lime `#C6F45A` as highlight, on `#F5F7FC` (dark: `#0A0E1A`). Fonts: Space Grotesk (headings), Inter (text), Fraunces italic (highlighted words), installed with `@fontsource` and bundled by Vite.
- **Why**: a dynamic, recognisable look for a student shop; every pair of colours used for text passes WCAG AA in both themes; fonts served by our own build, so no request to Google and nothing to declare about tracking.
- **Consequence**: only `main.css`, the logo and the favicon change; the components keep using the same token names. Three small dependencies to keep up to date (Dependabot).

### D16 — Faster CI: only what changed runs, one required check

- **Context**: every push ran the whole pipeline (about 4 minutes), even for a change to the frontend or the docs only, and the pull requests waited for it.
- **Decision**: `ci.yml` becomes an orchestrator. A first job finds the changed folders (`dorny/paths-filter`) and only the matching parts run; each part is a reusable workflow (`_backend.yml`, `_frontend.yml`, `_database.yml`, `_audit.yml`, `_docker.yml`). Docker layers are kept in the GitHub Actions cache. The branch protection requires one check, **CI OK**, which fails if any part that ran failed. Pull requests use GitHub auto-merge.
- **Why**: the same checks as before, without waiting for the ones that cannot be affected. Everything still runs on `main` after each merge, so a release is always made from a fully checked commit.
- **Consequence**: a change to the CI itself (`.github/workflows/`, `.node-version`) runs every part. The Node.js version is read from `.node-version` by every workflow. CodeQL and a nightly image scan run in a separate workflow (`security.yml`) that does not block the pull requests.

### D17 — Simulated payment with tokens, like a real provider in test mode

- **Context**: the checkout confirmed orders without any payment step (#120). A real provider (Stripe) needs an account, keys and webhooks, out of scope for the course.
- **Decision**: a **simulated gateway**. The browser checks the test card (Luhn, expiry, CVC) and turns it into a token (`tok_visa`, `tok_declined`...); the API only receives the token, charges it once for the whole cart inside the checkout transaction, and stores one payment per order (reference, brand, amount). A declined card answers **402** and nothing is created; cancelling an order marks its payment refunded.
- **Why**: the same flow and the same security rule as a real provider (the card number never reaches our server, BR5), with no secret to manage. The UI says clearly that the payment is simulated.
- **Consequence**: replacing it with Stripe means swapping `PaymentGateway.charge` and the browser tokenizer; the orders, payments table and tests stay. Declined payments are counted (`shop_payments_declined_total`).

### D18 — Invoices drawn by our own small PDF writer

- **Context**: the customer downloads the invoice of an order (#89). PDF libraries (pdfkit, puppeteer) add dependencies to install, audit and update, or a whole browser in the image.
- **Decision**: a minimal PDF writer in the backend (`invoices/pdf-document.ts`, about 150 lines): one A4 page, the standard Helvetica fonts, text, rectangles and lines. The invoice is built from the order response and served by `GET /orders/:id/invoice`.
- **Why**: an invoice is simple text and lines; no new dependency, no font file, a file of a few kilobytes, and the writer is fully unit-tested (exact cross-reference offsets, escaping, WinAnsi characters such as €).
- **Consequence**: only Latin characters are supported (others print as "?"), which covers French names. A richer layout would justify a library later.

### D19 — Product photos in a Docker volume, served by Nginx

- **Context**: the staff wants to upload a photo instead of pasting a URL (#82). The photos must survive a new deployment and not slow the API.
- **Decision**: the API checks the file (2 MB max, JPEG/PNG/WebP recognised by its first bytes, never by its name) and writes it under a random name in a named volume `uploads`. The same volume is mounted read-only in the frontend container, where Nginx serves `/api/uploads/` with a 7-day cache and `nosniff`. Without Docker, the API serves the folder itself.
- **Why**: no external storage service to create or pay for; a volume keeps the files across `docker compose up --build`; Nginx serves static files far better than Node. Random names and the byte check stop path tricks and HTML or SVG files posing as images.
- **Consequence**: one server only (a volume is local); with several backend replicas, an object store (S3, MinIO) would replace it. The volume must be included in the backups (#108).

### D20 — Catalog pages: a plain array and an X-Total-Count header

- **Context**: the catalog needs a search, a sort and pages (#86); `GET /products` already returns an array used by the home page, the product page and the smoke tests.
- **Decision**: new optional query parameters, validated by a DTO (`q`, `association`, `sort`, `page`, `limit` up to 100, which is also the default). The body stays an array and the total count goes in an `X-Total-Count` header. The search is a `LIKE` on the name and the description, with `%` and `_` escaped; each sort ends on the id so that pages never overlap. The filters of the catalog page live in its URL.
- **Why**: no breaking change for the current callers; the header is a common REST convention; `LIKE` is enough for a few hundred products and needs no extra index or service.
- **Consequence**: a much larger catalog would need a FULLTEXT index (or a search engine) instead of `LIKE '%…%'`.

### D21 — A deleted account is anonymised, not erased

- **Context**: GDPR gives the customer the right to delete their account (#124), but each order belongs to an association that needs its history (who ordered what, its revenue).
- **Decision**: `DELETE /account` replaces the email (`deleted-<id>@deleted.invalid`), the name and the password hash, and sets `deleted_at`. The row stays, so the orders keep their customer, now anonymous. The JWT guard reads the account on every request, so the tokens of a deleted account stop working at once. Deletion is refused while an order is still to collect, and for staff accounts.
- **Why**: it removes every personal data without breaking the foreign keys of the orders nor the figures of the associations; it is what real shops do (legal obligation to keep invoices). Checking the account in the guard costs one indexed query per request.
- **Consequence**: the same email can register again (a new, empty account). A deleted account cannot be restored.

### D22 — Emails through SMTP, caught by Mailpit outside production

- **Context**: the customer must know when their order is ready (#112), without a real email account for development or the CI.
- **Decision**: the backend sends emails with `nodemailer` to the SMTP server of `MAIL_HOST`. Docker Compose runs Mailpit, which keeps every email and shows it on http://localhost:8025; the CI reads them through its API (smoke test 15e). The email is sent after the status change is committed, without waiting for it; a failure is logged and counted (`shop_mails_failed_total`).
- **Why**: SMTP is the standard, so going to production is only a matter of `MAIL_HOST`; Mailpit makes the emails visible and testable without any risk of mailing real people.
- **Consequence**: no retry: an email lost while the server is down is not sent again (a queue would be the next step).

### D23 — Rate limit on login and register only

- **Context**: without a limit, a script can try thousands of passwords on one account, or create thousands of accounts (#94).
- **Decision**: `@nestjs/throttler` allows `AUTH_RATE_LIMIT` attempts (default 10) per `AUTH_RATE_TTL` seconds (default 60) on each of `POST /auth/login` and `POST /auth/register`, per client IP, then answers 429 with `Retry-After`. The other routes are not limited. The backend trusts `X-Forwarded-For` only from private addresses (Nginx in the Docker network), so each client is counted, not Nginx.
- **Why**: these two routes are the targets of brute force; limiting the catalog would only slow down real customers. In-memory counting is enough for one backend container.
- **Consequence**: with several backend replicas the counters would not be shared (a Redis store would be needed). Students behind the same university IP share the limit, hence 10 and not 3.

### D24 — Security headers: Nginx for the site, helmet for the API

- **Context**: the site must resist the common web attacks (injected scripts, clickjacking, MIME sniffing) and no secret may reach the repository (#111).
- **Decision**: Nginx sends a strict Content Security Policy with the site (`docker/security-headers.conf`): everything from this origin, no inline script or style attribute, no framing; plus `nosniff`, `DENY`, a referrer policy and a permissions policy (camera for this site only, for the pickup desk). The API adds its own with `helmet`: a policy that loads nothing (`default-src 'none'`), since it only answers JSON and files. CORS only allows the frontend origins (`CORS_ORIGINS`). gitleaks scans the whole history on every PR (job of `CI OK`); the findings checked by hand are listed in `.gitleaksignore`.
- **Why**: the site and the API do not need the same policy; the strictest one for each. The browser test of every page (with the QR codes, the photo preview and the dark theme) showed no blocked resource. A secret found after the merge is already public: it must be stopped before.
- **Consequence**: a new external resource (a CDN font, an analytics script) must be added to the policy on purpose. `server_tokens off` hides the Nginx version.

### D25 — API documentation generated from the code (Swagger)

- **Context**: the frontend, the tests and the course reviewers need an up-to-date list of the routes, their bodies, their errors and who may call them (#93).
- **Decision**: `@nestjs/swagger` builds the OpenAPI document when the backend starts: the Nest CLI plugin reads the DTOs (with their `class-validator` rules) and the comment above each route, which becomes its summary. Swagger UI is served on `/api/docs`, the document on `/api/docs/openapi.json`. Every route asks for the JWT ("Authorize" button), except the ones marked `@Public()`, which now also remove the lock in the documentation. `SWAGGER_ENABLED=false` hides it.
- **Why**: a document written by hand (or a Postman collection) goes out of date at the first change; generated from the code, it cannot. The CI smoke test checks it is served and that public and protected routes are marked correctly.
- **Consequence**: the documentation page gets its own Content Security Policy (`'unsafe-inline'` styles, needed by Swagger UI), only on `/api/docs`; the rest of the API keeps `default-src 'none'`. The response bodies are not all described (entities returned as is), the request bodies and parameters are.

### D26 — Integration tests on a real MySQL, next to the unit tests

- **Context**: the unit tests fake the database, so they cannot catch a wrong query, a missing migration, a transaction that does not roll back or a guard forgotten on a route (#19, #109).
- **Decision**: `backend/test/*.e2e-spec.ts` start the whole Nest app (`configureApp`, shared with `main.ts`) and call it with supertest, on the MySQL of the CI job "Database", after its migrations and seeds. They cover register/login, the catalog, the checkout split per association with the stock, a declined card, the statuses and the pickup, the cancellation, the roles (401/403) and the GDPR deletion. Each test creates its own customer (unique email) and reads the stock before acting, so the suite can run again on the same database. `AuthService` and `JwtAuthGuard` also have unit tests; the coverage threshold is raised to just under the new level.
- **Why**: one MySQL started by the CI already exists for the migrations: the API tests reuse it instead of a second job. Testing through HTTP also checks the validation pipe, the guards and the serialization, which unit tests skip.
- **Consequence**: the integration tests need a running database (an explicit error says so). They do not count in the coverage threshold, which measures the unit tests only. The rate limit of #94 is raised for them; the smoke tests check it.

### D27 — Daily backups by a Compose service, restore tested in the CI

- **Context**: a mistake (a product deleted, a bad migration) or a broken volume would lose the orders of the associations; a backup that was never restored may not work (#108).
- **Decision**: a `backup` service, from the same `mysql:8.4` image as the database, runs `docker/backup/backup.sh`: a `mysqldump --single-transaction` (one consistent snapshot, the shop keeps working) compressed with gzip, and a copy of the `uploads` volume, at start and then daily, kept 7 days in a `backups` volume. `restore.sh` refuses to run without `--yes` and checks the dump is complete before touching anything. The CI job "Database" backs up its MySQL, restores into an empty database and compares every table; the smoke tests check the service made its first backup. The steps are in `docs/runbook.md`.
- **Why**: same image as the database, so the same `mysqldump` version and nothing to build; plain shell scripts, run the same way by Compose and by the CI. A copy of the photos instead of an archive: the photos are already compressed, and the image has no `tar`.
- **Consequence**: the backups stay on the same machine; copying them elsewhere (`docker compose cp`) is a manual step of the runbook. A restore loses what was done after the backup (up to one day).

### D28 — Structured JSON logs, one line per request

- **Context**: text logs are hard to search or count, and nothing said which request a user, a route or an error belonged to (#95).
- **Decision**: with `LOG_FORMAT=json` (default in Docker), Nest's own logger writes JSON (`ConsoleLogger({ json: true })`), and a middleware adds one line per request, in the same shape, once the response is sent: method, route pattern, path, status, duration, user id and role, and a request id. Nginx creates the id (`$request_id`), the backend logs it and sends it back in `X-Request-Id`. 4xx are `warn`, 5xx `error`; the health check and the metrics are skipped unless they fail. A smoke test finds the line of a request by its id.
- **Why**: one JSON object per line is what log collectors (Loki, ELK, CloudWatch) read without any parsing rule; the route pattern groups the requests like the Prometheus metrics do. No extra library: Nest has a JSON mode, and the middleware is a few lines.
- **Consequence**: no body, query string, token or email is logged (personal data, GDPR); the user is only an id. Development keeps readable text logs with `LOG_FORMAT=text`.

### D29 — CD: images published to GitHub Container Registry on release

- **Context**: the stack could only be run by building it from the sources; nothing tied a version of the project to the images that run (#33).
- **Decision**: publishing a GitHub release (`vMAJOR.MINOR.PATCH`) starts `release.yml`: each image is built from the tag with the same Bake build and cache as the CI, scanned with Trivy (a fixable CRITICAL vulnerability stops the release), then pushed to `ghcr.io/<owner>/mini-ecommerce-<service>` as `0.8.0`, `0.8` and `latest` (not for a pre-release), with an SBOM, the build provenance and the OCI labels (source, version, commit). The push uses the `GITHUB_TOKEN` (`packages: write`), no personal token. `docker-compose.release.yml` runs the published images with the same configuration; the backend shows its version (`APP_VERSION`) in the API documentation.
- **Why**: GHCR is next to the code and free for a public repository; a release is a deliberate step, unlike a merge. An exact version (`0.8.0`) can be run again or rolled back to; `0.8` follows the patches.
- **Consequence**: the deployment itself (pulling the images on a server) stays manual, in the runbook, until a host is chosen. Rolling back across a migration needs the backup made before the upgrade.

### D30 — One workflow per part, CI OK waits for all of them

- **Context**: the CI was one workflow calling reusable ones (`_backend.yml`, `_docker.yml`...): their runs only appeared inside "CI", so GitHub listed them as empty workflows; Docker waited for the other parts; the database checks were one long job (#156).
- **Decision**: Backend, Frontend, Database, Docker and Audit are workflows of their own, started on every PR and push to main, in parallel, with their jobs split (quality, unit tests, build; migrations, integration tests, backup and restore in three jobs on three MySQL services). Each skips its jobs when its files did not change, so it still reports a result. "CI OK" (`ci.yml`) starts with them, waits through the GitHub API until the five have finished for the commit (`scripts/ci/ci-ok.sh`), and is green only if all five are; it stays the only required check, and reports each result to GitLab with a link to its run. Audit adds Dependency Review and a Conventional Commits check of the PR title; the nightly image scan has its own workflow.
- **Why**: each part has its own history and page, and a failure points to one workflow. A waiting job rather than a `workflow_run` trigger: it runs from the branch of the PR (so a change of the CI is tested by its own PR), attaches its check to the PR commit, and needs no change to the branch ruleset. Waiting costs a runner, free for a public repository.
- **Consequence**: when a failed workflow is re-run by hand, CI must be re-run too (documented in the runbook). A YAML error in one workflow makes it fail at startup, which CI OK reports as a failure.

### D31 — Run summaries, a pinned Trivy, scan and smoke tests in parallel

- **Context**: a red check meant reading a long log to find the failing test or vulnerability; Trivy ran from the `aquasec/trivy:latest` image, four times per run, each time downloading its database; the scan and the smoke tests ran one after the other (#156).
- **Decision**: every test job writes a JSON report that `scripts/ci/test-summary.mjs` turns into tables on the run page (failed tests with their error, every file, backend coverage per folder); the Trivy report, the smoke test steps and the backup row counts get tables too. Trivy 0.72.0 is installed from its GitHub release, checked against its SHA-256, with its database cached for the day, and scans each image once, in its own job, in parallel with the smoke tests.
- **Why**: the summary is the first page of a run, read in seconds. Pinning Trivy by version and checksum matters: in March 2026, stolen credentials were used to publish malicious Trivy releases and images, `latest` included; a pinned checksum refuses a replaced file. Parallel jobs shorten the Docker workflow, the longest one.
- **Consequence**: Trivy is updated by hand (version and checksum together). The smoke test job builds the images again from the layer cache written by the scan jobs.

### D32 — Weekly grouped dependency updates, merged by themselves

- **Context**: Dependabot opened PRs that waited to be merged by hand; the images of `docker-compose.yml` were not watched; once the security features of the repository were on, 26 known vulnerabilities showed in the backend dependencies and 5 in the frontend ones, all in development tools (#157).
- **Decision**: Dependabot runs every Monday morning with a cooldown of 7 days, groups the minor and patch updates (and the security updates) into one PR per ecosystem, and also watches `docker-compose.yml` and the composite actions. Its PR titles follow the Conventional Commits format of the PR title check. A workflow turns on auto-merge for the PRs with only minor or patch updates: they are merged once `CI OK` is green; a major update waits for a review. The mirror also runs daily, since a merge made by the GITHUB_TOKEN starts no workflow. The vulnerabilities are fixed: the unused `@nestjs/mau` removed, `npm audit fix`, and npm `overrides` forcing glob 15 and minimatch 11 under Jest and @vue/test-utils, whose latest versions still pin vulnerable ones.
- **Why**: a fixed day and a cooldown make updates predictable and skip a release broken (or hijacked) in its first days; security updates are not delayed. The CI is the safety net: an update merges only if every workflow is green. Majors may change behaviour, so a person reads them.
- **Consequence**: the `overrides` must be removed once Jest and @vue/test-utils catch up (runbook). The GitLab mirror can lag a few hours behind an automatic merge.

### D33 — E2E tests with Cypress on the whole stack

- **Context**: the unit, integration and smoke tests check the API and each component, but none of them uses the site like a person: a button that no longer calls the API, a guard of the router or a broken page would pass every check (#21).
- **Decision**: Cypress drives a real browser on the whole stack of Docker Compose (Nginx, API, MySQL), not on `vite preview` without an API. 7 scenarios cover the main paths: a visitor who finds a product and its association, a customer who signs up and pays for a hoodie in a size, a declined card, the manager who hands an order over with its pickup code, the manager who puts a product on sale with a size, the pages closed to each role, and the GDPR export and deletion. What a scenario needs before (an account, a paid order) is created through the API; only the path under test is clicked. A job of the Docker workflow runs them on a stack of its own, in parallel with the smoke tests, and writes the table of the scenarios in the summary of the run.
- **Why**: few e2e tests, on the paths that would hurt most if broken: they are slower and more fragile than the others, which keep covering the details (176 + 276 unit tests, 26 integration tests, 13 smoke test steps). Independent tests point to the broken path and can run alone; data created by the API keeps them short.
- **Consequence**: a change of a text or a button on those pages may need a change of the test. Every test signs up its own customer, so the CI stack has a higher limit of logins (the limit itself is checked by the smoke tests).

### D34 — Categories shared by every association

- **Context**: the catalog could be filtered by association and searched by words, but not by the kind of product: a student looking for a ticket or a T-shirt had to read every page (#122).
- **Decision**: a `categories` table (name, slug, position), shared by every association, and an optional `category_id` on a product. `GET /categories` lists them with the number of products on sale; `GET /products` takes `?category=<slug>`. The catalog shows a chip per category that has products, beside the chips of the associations, and keeps the choice in its URL; the product form offers the categories in a list, « Sans catégorie » by default; the product page links to its category. The 5 categories are created by the seeds; the admin cannot edit them from the site yet.
- **Why**: a short, common list keeps the filters the same for everyone, where free tags typed by each manager would split "T-shirt" and "Tshirt". Optional, so the existing products and a manager who does not choose one keep working; `ON DELETE SET NULL` keeps a product when a category is removed. A slug in the URL makes a filtered catalog a link to share.
- **Consequence**: a new category is added by a seed or a migration until an admin page exists. A product has only one category.

### D35 — A password change ends the other sessions

- **Context**: a user could not change their name nor their password (#87). The JWT has no server-side session: a token stays valid until it expires (1 hour), so a token stolen or left on a shared computer would survive a change of password.
- **Decision**: `PATCH /api/account` changes the first and last name; `POST /api/account/password` asks for the current password, stores the new hash and the date of the change in `users.password_changed_at`. The JWT guard, which already loads the account on every request (#124), refuses a token whose `iat` (issued at) is before that date, and the answer gives a new token so the current session goes on. The email is left out of the profile. The route is limited like the login (#94).
- **Why**: changing a password is what a user does when they fear their account is used by someone else; it must close the other sessions. A date on the account does it without a list of tokens or a blacklist, for one more column read in a query the guard already makes. Typing the current password stops someone who finds a session open; the rate limit stops guessing it. The email identifies the account and receives its messages: changing it needs a confirmation by email, out of scope here.
- **Consequence**: `iat` counts in seconds, so a token issued in the same second as the change is still accepted (the tests wait a second). Other tabs of the same browser get a 401 and log out. The reset of a forgotten password (#113) will use the same date.

### D36 — Forgotten password: a one-time link, hashed, behind a `#`

- **Context**: a user who forgot their password had no way back into their account (#113); the emails already go out through Mailpit (#112), and a change of password already ends the other sessions (D35).
- **Decision**: `POST /api/auth/forgot-password` creates 32 random bytes, stores their SHA-256 hash and an end 30 minutes later on the user (`password_reset_hash`, `password_reset_expires_at`), and emails `<APP_URL>/reset-password#token=<secret>`. It answers 204 whatever the email and does not wait for the email to be sent. `POST /api/auth/reset-password` finds the account by the hash of the secret, if the link has not expired, and sets the new password with the code of D35, which also clears the link. Both routes are limited like the login. The page of the link reads the secret, then removes it from the address bar.
- **Why**: the same answer for every email, without waiting for the SMTP server, does not tell whether an account exists. A hash, like a password, keeps a leak of the database from opening accounts; a fast SHA-256 is enough because the secret has 256 random bits, nothing to guess. After `#`, the secret is never sent to a server, so it does not land in the logs of Nginx or of the API (#95). One link per account (two columns, no new table) is enough: a new request replaces the previous link.
- **Consequence**: `APP_URL` must be the public address of the site (default `http://localhost:8081`). A link asked twice only works in its last version. The email client, not the site, decides how long the link stays in the inbox: 30 minutes limits the risk.

### D37 — Dashboards computed by the database, drawn without a chart library

- **Context**: the admin had no global view of the sales (#92) and a manager none of their association's (#84); the products and orders pages only listed rows.
- **Decision**: one route, `GET /api/stats?days=`, for both: the scope comes from the account (every association for an admin, their own for a manager, BR12), never from a parameter. MySQL computes everything with `GROUP BY` (per status, per day, per product, per association); the API fills the days without orders with zeros. The revenue leaves the cancelled orders out, because they are refunded (BR15). The page is the first one of the back office (`/admin`, `/manager`): five numbers, a bar chart of the revenue per day, the orders by status, the five best sellers and, for the admin, every association. The chart is a small SVG component: one series in the brand color, no legend, a tooltip on hover and on keyboard focus, and the same numbers in a table.
- **Why**: a `GROUP BY` sends a few dozen rows whatever the number of orders, where computing in the browser would load every order. A scope from the token cannot be widened by a manager. A chart library would add tens of kilobytes for one bar chart; an SVG drawn at the width of its box keeps the text readable on a phone, and the table gives the numbers to screen readers.
- **Consequence**: the days are UTC days (the server stores UTC): an order placed just after midnight in France counts on the day before. The periods are fixed (7, 30, 90, 365 days). Another kind of chart would need more code, or a library then.

### D38 — A ticket is a product, its pickup code is the ticket

- **Context**: the associations sell seats for their events (gala, parties), which were plain products: no date, no place, and an order waited for an association to mark it ready (#123).
- **Decision**: a `type` column on the products (`ITEM` or `TICKET`) with the date and place of the event, required for a ticket by the API and by a CHECK of the database. The stock of a ticket is its seats; a ticket has no sizes. The catalog leaves out the tickets of events that have started, and the checkout refuses them. An order of tickets only is created READY with its pickup code: My orders shows it as the ticket, with its QR code, and the association scans or types it at the entrance with the pickup desk of #119 (the order becomes PICKED_UP).
- **Why**: a ticket is sold, paid, counted in the stock and in the dashboards like any product: one column reuses all of it, where a table of events would double the catalog, the cart and the checkout. The pickup code is already random, single use and checked by the association: it is exactly what a ticket needs. A mixed order stays CONFIRMED because its items still have to be prepared.
- **Consequence**: one ticket per order, not per seat: two seats bought together share one code and are handed over together. A ticket order cannot be cancelled by its customer (only a CONFIRMED order can be), which fits a ticket. Changing the date of an event changes it on the tickets already sold.

### D39 — Favorites and back-in-stock alerts: two small tables, told after the change

- **Context**: a customer could not keep a product aside (#88), nor learn when a product out of stock was back without coming back to check (#125).
- **Decision**: two tables keyed by (customer, product), `favorites` and `stock_alerts`, with idempotent `PUT` and `DELETE` routes for the customers only; the page shows a heart on every card and, on a product out of stock, a button for an email. A request is accepted only while the stock is 0. After every change that can raise a stock (the staff edits a product or a size, an order is cancelled), the API calls `notifyBackInStock` once the change is saved: the requests of the products now in stock and on sale are removed one by one, and each removed request sends one email (Mailpit in development).
- **Why**: a composite key makes "once each" a rule of the database, and `PUT`/`DELETE` can be repeated without harm (a double click, a retry). Checking after the change rather than in a database trigger keeps the rule in the code, tested, and the email never blocks or undoes the change. Removing the row before sending means two changes at the same time cannot send the same email twice.
- **Consequence**: one email per request, then the customer asks again if they still want it. A stock changed in the database by hand tells nobody. The page loads the favorites and the alerts of the customer once per session.

### D40 — Accessibility checked by axe in the e2e tests, quality by Lighthouse CI

- **Context**: nothing checked that the pages stayed usable with a screen reader, a keyboard or low vision, nor how fast and well-formed they were (#114).
- **Decision**: a Cypress command runs axe-core (the engine of Lighthouse and of the browser extensions) on the page as it is: WCAG 2.1 A and AA rules, and a serious or critical problem fails the test; the minor ones are listed in its log. One spec checks the main pages of each role, in light and dark mode. Lighthouse CI runs in a job of its own on the stack served by Nginx, 3 times per page (the median is checked), on the home page and the catalog, with minimum scores: performance 80, accessibility 95, best practices 90, SEO 90; the scores go in the summary of the run and the reports are kept as an artifact. It has its own folder and lockfile (`tools/lighthouse/`), watched by Dependabot.
- **Why**: axe inside the e2e tests checks the pages in the states that matter (logged in, with data, dark mode), which a crawler cannot reach. The cypress-axe plugin does not support Cypress 16 yet; its job, injecting axe and reading the result, is 40 lines. Lighthouse adds what axe does not see (speed, SEO, best practices) and catches a heavy image or a missing meta before a user does. The first runs found real problems, now fixed: a button whose name hid its text, focusable bars of the chart without a role, decorative giant words read as low-contrast text (now drawn by CSS), no robots.txt.
- **Consequence**: a change of colour or of an icon button can fail the CI, which is the point. Lighthouse in a CI runner varies a little between runs: the median of 3 and a performance minimum of 80 leave room for it.

### D41 — Build the images once, every job runs the same images

- **Context**: four jobs of the Docker workflow built the images: the two scans, the smoke tests, the e2e tests and Lighthouse. They start together, so when a layer changed, the cache written by the scans was not there yet and each job built everything again; each job also copied the same 30 lines of setup, and started Prometheus, Grafana and the backups even when it did not use them (#191).
- **Decision**: a "Build images" job builds the backend and the frontend once (Bake, GitHub Actions layer cache), saves them with `docker save` and zstd, and hands them to the other jobs as an artifact kept one day. The scans load them; the jobs that need the stack call one composite action, `start-stack`: a throwaway `.env`, the images loaded, then `docker compose up --wait` of only the services they need (the e2e tests and Lighthouse start the shop; the smoke tests everything). In the CI, `docker-compose.ci.yml` puts the data of MySQL in a tmpfs. A failed job prints the logs of its containers with a second small action; nothing is stopped at the end, since the runner is thrown away.
- **Why**: "build once, test the same thing": the image scanned by Trivy is exactly the one the tests ran, not a rebuild that may differ. One build is also faster than four parallel builds of a changed layer. Each job still runs on its own machine, so they stay in parallel: a stack cannot be shared between jobs, and sharing one would make the tests wait for each other and disturb Lighthouse. A database in memory starts faster and costs nothing, its data being thrown away anyway.
- **Consequence**: the tests start once the build is done (about a minute), instead of all at once. A new job that needs the stack uses `start-stack` with the list of its services.
- **Measured** (#192, its first run compared with the runs before it): the e2e job went from 2 min 56 to 1 min 45, the smoke tests from 2 min 09 to 1 min 15, each Trivy scan from 40–80 s to 15–25 s, for one build of 38 s: about 30 % fewer runner minutes. The workflow still takes about 4 minutes from start to end, because Lighthouse (3 runs per page, about 2 minutes) is the longest job after the build.

### D42 — Load test with k6, by hand, results in Grafana

- **Context**: nothing said how the shop behaves with many users at the same time, nor whether a change made it slower (#110).
- **Decision**: a k6 script (`tools/k6/shop.js`) with two scenarios at the same time, through Nginx: visitors who browse the catalog (ramping up to 20, a pause between clicks) and customers who pay (a constant 2 checkouts a second). Goals as k6 thresholds: p95 under 500 ms (all requests and the checkouts alone), less than 1 % of failed requests, more than 99 % of checks passed; a missed goal fails the run. k6 is a service of docker compose behind the `load` profile, so `docker compose up` never starts it; it sends its metrics to Prometheus (remote write, now enabled) and a provisioned dashboard, **Load test (k6)**, shows them next to the metrics of the backend. A workflow runs the same test by hand on a runner and writes the table of the results in the summary.
- **Why**: a load test measures the stack, not the code: on every pull request it would cost minutes and give numbers that vary with the runner. By hand, before a release or after a risky change, it answers the real question. The same command on a computer and in the CI, and the same Grafana as the rest of the monitoring, keep it simple. The test creates its own product and customers, so it never sells out the seeds nor depends on their stock.
- **Consequence**: the limit of logins of #94 allows one run a minute. Prometheus accepts metrics pushed to it, which is fine on a computer and in the CI; a deployment that exposes it would turn the receiver off. The numbers of a CI runner say little about a server: they compare two versions, not a production load.
- **Measured** (first runs, 20 visitors and 2 checkouts a second for 2 minutes, no failure): on a runner, 4763 requests, p95 6 ms (checkout 13 ms); on Docker Desktop under Windows, 4621 requests, p95 63 ms (checkout 118 ms). k6 announces the end of its Prometheus output in its version 3: the image stays pinned to 2.4.0 until the script moves to OpenTelemetry.

### D43 — Releases with release-please

- **Context**: each release was created by hand with `gh release create --generate-notes`: the version was chosen by hand, the notes listed the pull requests (Dependabot included), and there was no changelog in the repository (#115).
- **Decision**: release-please (`release-please.yml`, manifest config) keeps one release pull request up to date on every push to `main`. The version follows SemVer from the Conventional Commits already checked on every pull request title and commit: `feat` gives a minor version, `fix` a patch, a breaking change a major one. The pull request adds the entry to `CHANGELOG.md`, grouped by type (features, fixes, documentation, tests, CI/CD, dependencies; `chore` hidden). Merging it creates the tag `vX.Y.Z` and the GitHub release with the same notes, which starts `release.yml` as before. One version for the whole repository (type `simple`): the backend and the frontend are released and deployed together, and the images get their version from the tag. The first version is forced to `1.0.0` (`release-as`), then removed.
- **Why**: the version and the notes come from the history instead of a person, the changelog is reviewed like code before the release, and the release is still a decision: nothing is published until the pull request is merged.
- **Consequence**: the workflow needs a fine-grained token limited to the repository (`RELEASE_GITHUB_ECOMMERCE`), because what the `GITHUB_TOKEN` creates starts no workflow: without it, the release pull request would get no CI and the release no images. The token expires and must be renewed (runbook). The versions in `package.json` are not used and stay as they are. The pull requests stay merge commits, to keep each step of a branch in the history (and in the changelog). release-please reads every commit, the merge commit included, and GitHub puts the title of the pull request in its body: the same change would be listed twice. So a pull request is merged with another body (`gh pr merge --body`, also in `dependabot-auto-merge.yml`); the merge commits made before, between 0.10.0 and 1.0.0, are taken out of the first changelog by hand.


### D44 — Up to date branches instead of a merge queue

- **Context**: the ruleset of `main` required `CI OK` on the branch of a pull request, not on the result of its merge. Two pull requests could each be green alone and break `main` together (one renames a function, the other calls it). This happens more with Dependabot and auto-merge, which merge several pull requests in a few minutes.
- **Decision**: the ruleset requires the branch to be up to date with `main` before the merge ("Require branches to be up to date before merging"), so `CI OK` is always the result of the code that lands on `main`. The workflow `update-branches.yml` runs after each push to `main` and brings up to date the pull requests that wait for their auto-merge: it merges `main` into their branch, or asks Dependabot to rebase its own.
- **Why**: a merge queue is the usual answer, but GitHub only offers it to repositories of organisations, and this one belongs to a personal account. Alone on the project, pull requests rarely wait for each other, so testing them one after the other costs little. Without the workflow, each one would have to be updated by hand after every merge.
- **Consequence**: when several pull requests wait, each merge starts the CI of the others again. The workflow uses the token of release-please, since what the `GITHUB_TOKEN` pushes starts no workflow. If the repository moves to an organisation, a merge queue replaces both the setting and the workflow (the workflows then also run on `merge_group`).

### D45 — Workflows linted by actionlint and zizmor, actions pinned to a major version

- **Context**: a mistake in a workflow (a wrong expression, an unknown input, a shell error) was only found when the workflow ran, sometimes after the merge; and a workflow can open a hole (a title of pull request run as code, a token with too many rights, credentials left on disk).
- **Decision**: the Audit workflow runs actionlint (with shellcheck on the `run:` scripts) and zizmor on `.github` when a workflow, an action or the configuration changes. zizmor fails from the medium level; the whole report is in the summary of the run. The two writes to `GITHUB_ENV` and `GITHUB_PATH` of the composite actions are marked as checked, since they only receive constants. Actions stay pinned to a major version (`actions/checkout@v7`), set in `.github/zizmor.yml`.
- **Why**: both tools are fast (seconds) and only run when the workflows change. Pinning to a major version keeps the workflows readable and Dependabot updates them every week; a commit SHA protects better against a moved tag, and is the next step, with the OpenSSF Scorecard (#229).
- **Consequence**: zizmor would report 51 references not pinned to a SHA without this policy; the policy is the single place to change when they are pinned.
