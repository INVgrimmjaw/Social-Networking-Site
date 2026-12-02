# syntax=docker/dockerfile:1
#
# InspyreX in one image: the API (Backend) also serves the built website (Frontend/dist) from the same
# address, so login cookies work without any CORS setup. See docker-compose.yml for how to run it.
#
# Stages:
#   frontend  builds the website into Frontend/dist
#   tools     the API with every package (dev ones too) and the generated Prisma client; also used on its
#             own for `prisma db push` (the "tools" service in docker-compose.yml)
#   app       what runs: runtime packages only, the generated client and the website. This is the default.

# One Node version for every stage. Change it here (it must stay 22 or newer, see Backend/package.json).
ARG NODE_VERSION=26

# ---- frontend: Frontend/dist
FROM node:${NODE_VERSION}-slim AS frontend
WORKDIR /app/Frontend
# Package files first, so Docker reuses the installed packages until they change.
COPY Frontend/package.json Frontend/package-lock.json ./
RUN npm ci
COPY Frontend/ ./
RUN npm run build

# ---- tools: the API with dev packages, Prisma client generated, TypeScript checked
FROM node:${NODE_VERSION}-slim AS tools
WORKDIR /app/Backend
COPY Backend/package.json Backend/package-lock.json ./
RUN npm ci
COPY Backend/ ./
# `npm run build` = prisma generate + typecheck. prisma.config.ts reads DATABASE_URL, but generating the
# client never connects, so a placeholder is enough here. The real one comes from docker.env at run time.
RUN DATABASE_URL=postgresql://build@localhost/build npm run build

# ---- app: the image that runs in production
FROM node:${NODE_VERSION}-slim AS app
ENV NODE_ENV=production \
    PORT=3000 \
    UPLOADS_DIR=/data/uploads
WORKDIR /app/Backend
COPY Backend/package.json Backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY Backend/ ./
COPY --from=tools /app/Backend/src/generated ./src/generated
# The API serves the website from ../Frontend/dist, FRONTEND_DIR's default.
COPY --from=frontend /app/Frontend/dist /app/Frontend/dist
# Uploaded images live on a volume mounted at /data/uploads. Docker copies this folder's owner onto a new
# volume, so the app (running as the unprivileged "node" user) can write to it.
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
EXPOSE 3000
# Docker marks the container unhealthy when /api/health stops answering 200 (it checks the database too).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Node runs the TypeScript directly (through tsx) as the container's main process, so `docker stop`
# reaches the app's graceful shutdown (finish requests in progress, close the database pool).
CMD ["node", "--import", "tsx", "src/index.ts"]
