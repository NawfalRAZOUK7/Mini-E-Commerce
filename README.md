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

| Service | URL |
|---|---|
| Frontend | http://localhost:8081 |
| Backend API | http://localhost:3000/api |
| MySQL | localhost:3307 (user and password from `.env`) |

Stop with `Ctrl+C`, or `docker compose down`. Add `-v` to also delete the database volume.

### Run in development mode (hot reload)

```bash
docker compose up db        # only MySQL

cd backend  && npm install && npm run start:dev   # http://localhost:3000/api
cd frontend && npm install && npm run dev         # http://localhost:5173 (proxies /api to the backend)
```
