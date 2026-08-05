#!/bin/sh
# Prepare the mounted data directory, then start the server.
# Existing databases are never overwritten: migrations are applied with
# `migrate deploy` (additive only) and the seed runs on first boot only.
set -e

DB_FILE="${DATABASE_URL#file:}"          # file:/data/app.db -> /data/app.db
mkdir -p "$(dirname "$DB_FILE")" "$UPLOADS_DIR"

if [ -f "$DB_FILE" ]; then
  FIRST_RUN=0
else
  FIRST_RUN=1
fi

# Sign-in tokens must survive restarts, so remember a generated secret.
if [ -z "$JWT_SECRET" ]; then
  SECRET_FILE="$(dirname "$DB_FILE")/.jwt_secret"
  if [ ! -f "$SECRET_FILE" ]; then
    node -e 'process.stdout.write(require("crypto").randomBytes(48).toString("hex"))' > "$SECRET_FILE"
    chmod 600 "$SECRET_FILE"
    echo "No JWT_SECRET given — generated one at $SECRET_FILE."
  fi
  JWT_SECRET="$(cat "$SECRET_FILE")"
  export JWT_SECRET
fi

echo "Commission Shop — database: $DB_FILE | uploads: $UPLOADS_DIR"
prisma migrate deploy --schema server/prisma/schema.prisma

if [ "$FIRST_RUN" = "1" ]; then
  echo "New database — seeding settings, admin user, permissions and sample crops."
  tsx server/prisma/seed.ts
else
  echo "Existing database found — migrations applied, seed skipped."
fi

exec tsx server/src/index.ts
