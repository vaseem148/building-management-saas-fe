# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
RUN npm install -g pnpm@11.3.0
WORKDIR /app

FROM base AS build
# The /api/* rewrite target and NEXT_PUBLIC_* values are baked in at build time.
ARG API_URL=http://127.0.0.1:4003
ARG NEXT_PUBLIC_WS_URL=ws://127.0.0.1:4003
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3003
ENV API_URL=$API_URL \
    NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3003 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3003/en >/dev/null || exit 1
CMD ["node", "server.js"]
