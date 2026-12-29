# Runbook

Operations on the Docker Compose stack: what to do, and how to check it worked.
Commands are run from the root of the repository (PowerShell or bash).

| Situation | Section |
|---|---|
| Start, stop, update the stack | [Start, stop, update](#start-stop-update) |
| An alert fired, the shop is down or slow | [An alert fired](#an-alert-fired) |
| Find a request or an error | [Logs](#logs-95) |
| Save, copy or restore the data | [Backups](#backups-108) |
| A red pull request | [The CI failed](#the-ci-failed-156), [An e2e test failed](#an-e2e-test-failed-21) |
| Dependabot | [Dependency updates](#dependency-updates-157) |
| Measure the speed under load | [Load test](#load-test-110) |
| Publish, run or roll back a version | [Releases](#releases-33-115) |

## Start, stop, update

### Start

```bash
cp .env.example .env          # the first time: change every password of .env
docker compose up -d --build
docker compose ps             # db, backend and prometheus "healthy", the others "running"
```

The backend applies the pending migrations, then the seeds (`SEED_ON_START=true`), before it
answers: the first start takes about a minute. Check it from the outside:

```bash
curl -s http://localhost:8081/api/health      # {"status":"ok",...}
```

| Service | Address |
|---|---|
| Shop | http://localhost:8081 |
| API documentation | http://localhost:3000/api/docs |
| Grafana (`GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`) | http://localhost:3001 |
| Prometheus (alerts: Status > Alerts) | http://localhost:9090 |
| Mailpit (the emails of the shop) | http://localhost:8025 |

### Stop

```bash
docker compose stop           # stops, keeps the containers and the data
docker compose down           # removes the containers, keeps the volumes (data, photos, backups)
```

`docker compose down -v` also **deletes the volumes**: the database, the photos and the
backups. Only for a clean restart of a development machine, after copying the backups out.

### Update

1. Make a backup: `docker compose exec backup bash /scripts/backup.sh`.
2. Get the new code: `git switch main` then `git pull` (or choose a released version, see
   [Run a release](#run-a-release)).
3. Rebuild and restart what changed: `docker compose up -d --build`. The backend applies the
   new migrations when it starts.
4. Check: `docker compose ps`, `/api/health`, then `docker compose logs backend` for errors.
5. If the new version is broken: [Go back to the previous version](#go-back-to-the-previous-version).

A change of `.env` needs `docker compose up -d` (the containers are created again with the new
values); a change of `docker/prometheus/` or `docker/grafana/` needs
`docker compose restart prometheus grafana`.

## An alert fired

The rules are in `docker/prometheus/alerts.yml`. Prometheus shows them in Status > Alerts
(http://localhost:9090/alerts), Grafana on the **Mini E-Commerce** dashboard.

### BackendDown (critical)

Prometheus has not reached the backend for 1 minute: the API, so the whole shop, is down.

1. `docker compose ps backend`: is it `exited`, `restarting` or `unhealthy`?
2. `docker compose logs --tail 100 backend`: the cause is usually at the end. A failed migration,
   a wrong value in `.env`, or the database that does not answer.
3. Database: `docker compose ps db` and `docker compose logs --tail 50 db`. A full disk shows
   here (`docker system df`).
4. Start it again: `docker compose up -d backend`. If the last update broke it, go back to the
   previous version; if the data is damaged, [restore](#restore) the last backup.
5. The alert clears by itself one scrape after the backend answers again.

### HighErrorRate (warning)

More than 5 % of the requests ended with a 5xx error over 5 minutes.

1. Grafana, panel "Réponses par code HTTP" and "Requêtes par route": which route fails?
2. The errors in the logs, with their request id:
   `docker compose logs --no-log-prefix backend | grep '^{' | jq -c 'select(.level == "error")'`.
3. A database error (connection, lock wait): check `db` as above. A bug of the last version:
   go back to the previous one, then open an issue with the request id.

### SlowRequests (warning)

95 % of the requests are not answered within 1 second, for 5 minutes.

1. Grafana, "Temps de réponse (p50, p95)" and "Requêtes par route": one slow route (a query to
   index) or all of them (the machine is overloaded)?
2. `docker stats`: the CPU and the memory of each container.
3. Compare with a load test on the same version ([Load test](#load-test-110)): a route much
   slower than its p95 of the last run points to the change that slowed it down.

## The CI failed (#156)

The pull request shows **CI OK** in red. Open it: its summary lists the five workflows with
their result and a link to each run.

1. Open the red workflow (Backend, Frontend, Database, Docker or Audit). Its summary often says
   enough: the failed test and its error, the CRITICAL vulnerability and its fixed version, the
   smoke test step that failed. Otherwise open the red job and step.
2. Fix the problem and push: every workflow and CI OK run again.
3. If the failure was temporary (a network error, a registry down), re-run the red workflow
   ("Re-run failed jobs"), then re-run **CI** too: CI OK reads the results only once per run.

The PR title is checked by Audit: renaming the PR runs Audit and CI OK again by itself.

A red smoke test step of Docker ("Smoke 8/13 - pickup code and email") points to one script
of `scripts/ci/smoke/`. To run it on your machine, start the stack with the values of the CI
(`DB_PASSWORD=ci-password`, `SEED_ADMIN_PASSWORD=ci-admin-password`,
`SEED_MANAGER_PASSWORD=ci-manager-password` in `.env`), then run the steps in order from Git Bash:
`bash scripts/ci/smoke/01-startup.sh`, `bash scripts/ci/smoke/02-auth-roles.sh`... Each step
hands its tokens to the next ones through a temporary folder (`SMOKE_STATE`).

## An e2e test failed (#21)

The summary of the Docker run has the table of the Cypress scenarios, with the error of the
failed one; its screenshots (the page at the moment of the failure) are in the artifact
`cypress-screenshots` of the run.

1. Read the error and the screenshot: a text or a button that changed, a page that does not
   load, an API error (the container logs are at the end of the job).
2. Run the same scenario on your machine with the Cypress window, which replays every step:
   `docker compose up -d`, then in `frontend/`:
   `npx cypress open --e2e --env managerPassword=<SEED_MANAGER_PASSWORD of .env>`.
3. If the page changed on purpose, update the test; otherwise fix the page.

## Dependency updates (#157)

Nothing to do for most of them: every Monday morning Dependabot opens its PRs, the CI checks them,
and the minor and patch updates are merged by themselves once `CI OK` is green. GitLab gets them
with the daily run of the mirror (05:47 UTC), or with the next push.

- **A major update** (its PR has a notice "Major update ... to review"): read its release notes
  (linked in the PR), then merge it by hand if the CI is green, or fix what it breaks on its branch.
  MySQL is the exception: its major versions are ignored (`dependabot.yml`), the database stays on
  the 8.4 LTS line. Moving to another major version is a migration: make a backup, test the restore
  on the new version, then change the image by hand.
- **An old Dependabot PR is "BLOCKED"** (opened before a change of the CI, so it has no `CI OK`):
  comment `@dependabot rebase` on it; Dependabot updates it and the CI runs again.
- **A Dependabot PR is red**: open it like any other red PR (see "The CI failed"). If it cannot
  be fixed now, close it with a comment: Dependabot opens a new one with the next release.
- **A security alert** (Security tab, "Dependabot"): a security PR follows at once if a fixed
  version exists. If the vulnerable package is pinned by another one (as glob and minimatch under
  Jest), force the fixed version with `overrides` in `package.json`, then run all the tests.

The `overrides` of `backend/package.json` and `frontend/package.json` (glob 15, minimatch 11) can be
removed once Jest and @vue/test-utils depend on these versions: remove them, run `npm install`
and `npm audit`.

## Logs (#95)

With `LOG_FORMAT=json` (the default in Docker Compose), the backend writes one JSON line per
log and one per request, on its standard output:

```json
{"level":"log","pid":1,"timestamp":1798036689290,"context":"HTTP","message":"GET /api/auth/me 200 7.95 ms","requestId":"0f6c...","method":"GET","route":"/api/auth/me","path":"/api/auth/me","status":200,"durationMs":7.95,"userId":2,"role":"MANAGER"}
```

- `route` is the route pattern (`/api/orders/:id`), `path` the real one (without the query string).
- `level` is `warn` for a 4xx answer and `error` for a 5xx. `userId` and `role` are `null` for an
  anonymous request. No body, password, token or email is ever logged.
- `/api/health` and `/api/metrics` are only logged when they fail (they are called every few seconds).
- `requestId` is set by Nginx and sent back in the `X-Request-Id` header: a user who reports
  an error can give it, and the request is found in the logs.

```bash
docker compose logs --no-log-prefix backend | grep '"context":"HTTP"'
# Only the server errors, readable (jq installed on your machine)
docker compose logs --no-log-prefix backend | grep '^{' | jq -c 'select(.level == "error")'
# One request, by the id of its X-Request-Id header
docker compose logs --no-log-prefix backend | grep 0f6c
```

`LOG_FORMAT=text` gives the colored Nest logs again (request lines stay JSON); `LOG_REQUESTS=false`
stops the request lines.

## Backups (#108)

### What is saved, where, how long

The `backup` service of `docker-compose.yml` (scripts in `docker/backup/`) saves, when the
stack starts and then every `BACKUP_INTERVAL` seconds (default 86400, once a day):

| What | File in the `backups` volume |
|---|---|
| The whole database (`mysqldump --single-transaction`, gzip) | `/backups/mini_ecommerce-<date>-<time>.sql.gz` |
| The product photos (`uploads` volume) | `/backups/uploads-<date>-<time>/` |

Dates are UTC. Backups older than `BACKUP_KEEP_DAYS` days (default 7) are deleted.
A dump is written as `.part` first and renamed only once complete.

The `backups` volume lives on the same machine as the database: it protects against a
mistake (a deleted product, a bad migration), not against the loss of the machine.
Copy the backups elsewhere regularly (see below).

### Check the backups

```bash
docker compose logs backup              # "database saved to ..." after each backup
docker compose exec backup ls -lh /backups
```

### Make a backup now

Before a risky operation (migration by hand, restore, upgrade):

```bash
docker compose exec backup bash /scripts/backup.sh
```

### Copy the backups out of Docker

```bash
docker compose cp backup:/backups ./backups
```

`backups/` is ignored by git: never commit a dump (it holds the customers' data).

### Restore

The restore replaces every table of the database with the content of the dump, and puts
the photos of the same backup back. Orders placed after the backup are lost.

1. Make a backup of the current state first (see above): it is the way back.
2. Stop the backend, so that nobody orders during the restore:

   ```bash
   docker compose stop backend
   ```

3. Restore the newest backup, or a given one:

   ```bash
   docker compose exec backup bash /scripts/restore.sh --yes latest
   docker compose exec backup bash /scripts/restore.sh --yes /backups/mini_ecommerce-20261223-020000.sql.gz /backups/uploads-20261223-020000
   ```

   The script checks that the dump is complete before touching the database; without
   `--yes` it does nothing.

4. Start the backend again: it applies the migrations newer than the dump, if any.

   ```bash
   docker compose start backend
   ```

5. Check: `http://localhost:8081` shows the catalog, and `http://localhost:3000/api/health`
   answers `"database": "up"`.

### Restore a backup copied on your machine

```bash
docker compose cp ./backups/mini_ecommerce-20261223-020000.sql.gz backup:/backups/
docker compose exec backup bash /scripts/restore.sh --yes /backups/mini_ecommerce-20261223-020000.sql.gz
```

### How the restore is tested

On every pull request that changes the backend, the CI job "Database" backs up its seeded
MySQL with `backup.sh`, restores the dump into an empty database with `restore.sh`, checks that
every table has the same number of rows and runs a query on the restored data. It also checks
that a cut dump is refused. The Docker smoke tests check that the service made a complete
dump of the database and a copy of the photos when the stack started.

## Load test (#110)

Before a release, or after a change that may slow the shop down (a query, an index):

1. `docker compose up -d`, then `docker compose --profile load run --rm k6`. The test lasts
   about 2 minutes; `K6_VUS=50 docker compose --profile load run --rm k6` sends more visitors.
2. Open Grafana (http://localhost:3001), dashboard **Load test (k6)**: the requests per second,
   the p95 per route and the failures, while the **Mini E-Commerce** dashboard shows the same
   minutes from the side of the backend.
3. The table of the results is in `tools/k6/results/summary.md` (`summary.json`: every metric).
   An exit code 99 means a goal was missed (p95 < 500 ms, failures < 1 %, checks > 99 %).

The setup signs up 8 customers and logs them in: the limit of #94 (10 a minute per IP) allows
one run a minute. A failed setup says "wait a minute". The test puts its own product on sale
(a huge stock, so the seeds are never sold out) and takes it off sale at the end; its orders
stay, as test data. In the CI: Actions > Load test > Run workflow.

## Releases (#33, #115)

### Publish a release

Releases are made by release-please (`release-please.yml`): after every merge into `main`, it
updates one pull request **chore(main): release X.Y.Z**. It holds the next version, chosen from
the commits since the last release (`feat` raises the minor version, `fix` the patch version, a
`!` or a `BREAKING CHANGE` footer the major version), and the new entry of `CHANGELOG.md`.

1. Check that `main` is green and that the milestone has no open issue left.
2. Read the release pull request (`gh pr list --label "autorelease: pending"`): the version and
   the changelog. Its CI runs like on any pull request.
3. Merge it once `CI OK` is green:

   ```bash
   gh pr merge <number> --merge --delete-branch --body "Merged with its commits, listed one by one in the changelog"
   ```

   release-please then creates the tag `vX.Y.Z` and the GitHub release, with the changelog as
   notes (run "Release Please" on `main`).
4. The release starts the workflow "Release images". It builds both images from the tag, refuses
   to publish fixable CRITICAL vulnerabilities (Trivy), then pushes them to GitHub Container
   Registry:

   | Image | Tags |
   |---|---|
   | `ghcr.io/nawfalrazouk7/mini-ecommerce-backend` | `1.0.0`, `1.0`, `latest` |
   | `ghcr.io/nawfalrazouk7/mini-ecommerce-frontend` | `1.0.0`, `1.0`, `latest` |

   A pre-release never moves `latest`. Follow it with `gh run watch`.

5. The first time only: the packages are private when GitHub creates them. To let anyone pull
   them, open each package (profile, "Packages"), "Package settings", "Change visibility": Public.

To choose the version by hand (e.g. the first `1.0.0`), set `"release-as": "1.0.0"` for `"."` in
`release-please-config.json`, and remove it after the release; otherwise every next release
would ask for the same version.

### The token of release-please

The release pull request and the release must start workflows (the CI, then "Release images"),
and so must the pull requests that "Update branches" brings up to date (D44). GitHub does not
start any for what the `GITHUB_TOKEN` creates, so both workflows use the secret
`RELEASE_GITHUB_ECOMMERCE`: a fine-grained personal access token.

1. GitHub, Settings > Developer settings > Personal access tokens > Fine-grained tokens >
   Generate new token. Repository access: only `Mini-E-Commerce`. Permissions: Contents, Issues
   and Pull requests, all "Read and write". An expiration date (e.g. 90 days).
2. Save it without showing it: `gh secret set RELEASE_GITHUB_ECOMMERCE` and paste it at the prompt.
3. When it expires, the runs "Release Please" and "Update branches" fail with a 401: create a
   new one the same way.

If the run failed for a temporary reason, publish the same tag again:
`gh workflow run release.yml -f tag=v1.0.0`.

### Run a release

The `.env` and the volumes stay the same; only the two images change. Make a backup first.

```powershell
docker compose exec backup bash /scripts/backup.sh
$env:APP_VERSION = "1.0.0"
docker compose -f docker-compose.yml -f docker-compose.release.yml up -d
```

(bash: `export APP_VERSION=1.0.0`.) The backend applies the migrations of the new version when it
starts. Check `http://localhost:3000/api/docs`: the version is shown next to the title.

### Go back to the previous version

```powershell
$env:APP_VERSION = "0.7.0"
docker compose -f docker-compose.yml -f docker-compose.release.yml up -d
```

If the new version added a migration that the old one does not know, restore the backup made
before the upgrade (see "Restore" above): an old backend on a newer schema is not supported.

