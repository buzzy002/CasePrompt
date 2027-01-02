# The API image (OPS-032). Build it from the repository root:
#   docker build -f api/Dockerfile -t caseprompt-api .
# It keeps the layout of the repository, api/ next to cases/: the API finds the case files,
# their images and the prompts with relative paths (CASE-001, API-040).

# The Node version of .nvmrc.
FROM node:26-slim AS base
# Prisma's schema engine needs openssl.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app/api

# Production dependencies, with tsx and prisma: the commands of CASE-030 and API-030 and the
# migrations (OPS-033) run in this image.
FROM base AS production-deps
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev
# npm may block this postinstall script. Without it, Prisma would download its schema engine
# on first use, and a start would depend on the network.
RUN node node_modules/@prisma/engines/scripts/postinstall.js \
  && ls node_modules/@prisma/engines/schema-engine-*

FROM base AS build
COPY api/package.json api/package-lock.json ./
RUN npm ci
COPY api/ ./
# `prebuild` generates the Prisma client in src/generated, which git ignores.
RUN npm run build

FROM base AS final
LABEL org.opencontainers.image.source=https://github.com/buzzy002/CasePrompt
# No request to Prisma's or npm's servers at run time.
ENV CHECKPOINT_DISABLE=1 \
  NPM_CONFIG_UPDATE_NOTIFIER=false
COPY --from=production-deps /app/api/node_modules ./node_modules
COPY --from=build /app/api/dist ./dist
COPY --from=build /app/api/src ./src
COPY api/scripts ./scripts
COPY api/prisma ./prisma
COPY api/prompts ./prompts
COPY api/package.json api/prisma.config.ts api/tsconfig.json ./
COPY cases /app/cases
USER node
EXPOSE 3000
# CMD, not ENTRYPOINT: the deployment runs scripts/release.sh alone in a one-off container.
CMD ["sh", "scripts/start.sh"]
