# Club Links: one image with the API, short-link redirects and the built web app.
# On the server it runs beside its own PostgreSQL in deploy/compose.yml, behind the host's nginx.

# ---- Build the web app and the backend ----
FROM oven/bun:1.3.14-slim AS build
WORKDIR /app

# Git hooks aren't needed in the image.
ENV HUSKY=0
# bun.lock is migrated from package-lock.json (bun pm migrate) and holds the same versions.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build && bun run build:backend

# ---- Production: runtime dependencies and the built files only ----
FROM oven/bun:1.3.14-slim AS production
# Security updates released since the base image was built.
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
WORKDIR /app

ENV NODE_ENV=production
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production --ignore-scripts && rm -rf /root/.bun/install/cache

# backend/package.json marks the compiled backend as CommonJS (the root package is ESM).
COPY backend/package.json ./backend/package.json
COPY --from=build /app/backend/dist ./backend/dist
COPY backend/migrations ./backend/migrations
COPY --from=build /app/dist ./dist

ENV PORT=8090
# The backend serves the built web app from here (createApp's staticDir).
ENV STATIC_DIR=/app/dist
EXPOSE 8090

# Nothing is written to disk, so run as the image's unprivileged user.
USER bun

# Applies pending migrations, then serves.
CMD ["bun", "backend/dist/index.js"]
