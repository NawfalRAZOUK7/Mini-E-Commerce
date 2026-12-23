# Build context: repository root (see docker-compose.yml),
# so the Nginx config can live in /docker.

# ---------- 1. Build the Vue app ----------
FROM node:26-alpine AS build
WORKDIR /app
# Cypress is only for e2e tests: don't download its binary in the image
ENV CYPRESS_INSTALL_BINARY=0
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Type-checking runs in CI; the image only needs the production bundle
RUN npm run build-only

# ---------- 2. Serve it with Nginx ----------
FROM nginx:1.31-alpine AS runtime
# Install the Alpine security fixes released since the base image was built
RUN apk upgrade --no-cache
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
# Security headers (#111), included by default.conf (outside conf.d: not loaded on its own)
COPY docker/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
