# 1. Build both apps
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY nest-cli.json tsconfig.json ./
COPY apps ./apps
RUN npm run build && npm run build:batch && npm prune --omit=dev

# 2. Only what is needed to run them
FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
RUN mkdir -p uploads/member uploads/field && chown -R node:node uploads

# not root: a hacked app must not control the whole container
USER node

# docker-compose.yml starts the batch server with its own command
CMD ["node", "dist/apps/uniplay-api/apps/uniplay-api/src/main.js"]
