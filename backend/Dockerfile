# Build context: repository root (see docker-compose.yml),
# because the image also needs /db (migrations + seeds).
# Files excluded from the context: backend/Dockerfile.dockerignore

# ---------- 1. Install all dependencies (needed to build) ----------
FROM node:26-alpine AS deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci

# ---------- 2. Build the NestJS app and /db ----------
FROM deps AS build
COPY backend/ ./
COPY db/ ../db/
RUN npm run build

# ---------- 3. Production dependencies only ----------
FROM node:26-alpine AS prod-deps
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------- 4. Runtime image ----------
FROM node:26-alpine AS runtime
# Install the Alpine security fixes released since the base image was built
# (e.g. brotli-libs CVE-2026-111497, found by Trivy in the CI)
RUN apk upgrade --no-cache
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/backend/dist ./dist
COPY --chown=node:node backend/package.json backend/docker-entrypoint.sh ./
# Product photos (#82): a volume is mounted here, writable by the node user
RUN mkdir -p /app/uploads && chown node:node /app/uploads
ENV UPLOADS_DIR=/app/uploads
# Version of the release (#33): shown in the API documentation, "dev" otherwise
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
# Migrations (+ optional seeds), then the API: see docker-entrypoint.sh
CMD ["sh", "./docker-entrypoint.sh"]
