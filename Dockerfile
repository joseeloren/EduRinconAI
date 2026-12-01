FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Build-only placeholder, no operational secrets or database connection.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm run version:check && npm run build

FROM node:22-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils python3 python3-venv && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 APP_HOST=0.0.0.0
COPY --from=build --chown=node:node /app /app
RUN node scripts/tts/setup.mjs && chown -R node:node /app/.local-inference/tts
RUN mkdir -p /app/public/models/uploads /app/backups && chown -R node:node /app/public/models/uploads /app/backups
USER node
EXPOSE 3301
CMD ["node", "scripts/operations/start.mjs"]
