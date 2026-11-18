# Mini E-Commerce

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
- `docs/` documentation ([conception](docs/conception/README.md))

## Getting started

### Run everything with Docker

Requirements: Docker Desktop (Docker Compose v2+).

```bash
cp .env.example .env        # then change the passwords in .env
docker compose up --build
```

On start-up the backend container applies the pending migrations, runs the seeds
(when `SEED_ON_START=true`, the default) and then starts the API, so the app comes
up with a ready database: 1 admin account and 10 sample products.

**Demo admin account**: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from your `.env`
(default email `admin@mini-ecommerce.local`).

| Service | URL |
|---|---|
| Frontend | http://localhost:8081 |
| Backend API | http://localhost:3000/api |
| MySQL | localhost:3307 (user and password from `.env`) |

Stop with `Ctrl+C`, or `docker compose down`. Add `-v` to also delete the database volume.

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
| POST | `/api/products` | Admin | Creates a product → `201` |
| PATCH | `/api/products/:id` | Admin | Updates only the fields sent → `200` |
| DELETE | `/api/products/:id` | Admin | **Deactivates** the product → `204` |

- Body of `POST`: `name`, `price` (≥ 0, 2 decimals max), `stock` (integer ≥ 0), optional `description` and `imageUrl`.
  Unknown fields are rejected with `400`.
- `DELETE` is a **soft delete** (`is_active = false`): the product disappears from the catalog but
  past orders keep it. `PATCH { "isActive": true }` brings it back.
- Public responses only contain `id`, `name`, `description`, `price`, `stock`, `imageUrl`;
  admin responses also include `isActive`, `createdAt` and `updatedAt`.


```bash
cd backend
npm test          # unit tests (Jest)
```
