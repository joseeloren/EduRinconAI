FROM pgvector/pgvector:pg16 AS pgtools
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm run version:check && npm run build

FROM node:22-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils python3 python3-venv libpq5 liblz4-1 libzstd1 && rm -rf /var/lib/apt/lists/*
COPY --from=pgtools /usr/lib/postgresql/16/bin/pg_dump /usr/local/bin/pg_dump
COPY --from=pgtools /usr/lib/postgresql/16/bin/pg_restore /usr/local/bin/pg_restore
WORKDIR /app
COPY --from=build --chown=node:node /app /app
RUN node scripts/tts/setup.mjs && chown -R node:node /app/.local-inference/tts && mkdir -p /app/backups /app/public/models/uploads && chown node:node /app/backups /app/public/models/uploads
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 APP_HOST=127.0.0.1 LOCAL_INFERENCE_ENABLED=0 BACKUP_PG_DRIVER=native
USER node
CMD ["node", "scripts/operations/start.mjs"]
