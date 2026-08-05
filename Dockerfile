# Commission Shop — single-image deployment (API + built client).
# The SQLite database and payment photos live on a mounted volume (/data),
# so they survive image rebuilds and can be backed up from the host.

# ---------- build ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Prisma's query engine needs OpenSSL.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Placeholder so `prisma generate` (npm postinstall) has a datasource URL.
ENV DATABASE_URL="file:/data/app.db"

# Manifests + schema first, so npm install is cached until dependencies change.
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY server/prisma server/prisma
RUN npm ci

# Sources, then build the client into client/dist.
COPY . .
RUN npm run build -w client

# ---------- runtime ----------
FROM node:22-bookworm-slim
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

# All overridable with `docker run -e ...`
ENV NODE_ENV=production \
    PORT=4000 \
    DATABASE_URL="file:/data/app.db" \
    UPLOADS_DIR="/data/uploads" \
    DEFAULT_PIN="1234" \
    TZ="Asia/Karachi"
# JWT_SECRET is deliberately not baked in: pass `-e JWT_SECRET=...`, otherwise
# the entrypoint generates one and keeps it in /data/.jwt_secret.

# tsx + prisma resolve whether npm hoisted them to the root or kept them in server/.
ENV PATH="/app/node_modules/.bin:/app/server/node_modules/.bin:${PATH}"

# Keep the repo layout: server/src/index.ts serves ../../client/dist.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server ./server
COPY --from=build /app/client/dist ./client/dist

COPY docker/entrypoint.sh /app/docker/entrypoint.sh
RUN chmod +x /app/docker/entrypoint.sh

VOLUME ["/data"]
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS "http://localhost:${PORT}/api/health" || exit 1

ENTRYPOINT ["/app/docker/entrypoint.sh"]
