# L'image de l'agent, construite depuis la racine du dépôt par le déploiement, sur le runner de GitHub.
FROM node:24-bookworm-slim AS build
RUN npm install --global pnpm@10.14.0
WORKDIR /app
# Les manifestes d'abord : les dépendances ne se réinstallent que quand ils changent.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY apps/agent/package.json apps/agent/
COPY apps/web/package.json apps/web/
COPY packages/schemas/package.json packages/schemas/
RUN pnpm install --frozen-lockfile --filter @vigie/agent...
RUN pnpm --filter @vigie/agent deploy --legacy --prod /deploiement
COPY sites.json ./
COPY packages/schemas packages/schemas
COPY apps/agent apps/agent
RUN pnpm --filter @vigie/agent build

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /deploiement/node_modules ./node_modules
COPY --from=build /app/apps/agent/package.json ./
COPY --from=build /app/apps/agent/dist ./dist
# Le volume monté dessus hérite du propriétaire à sa création.
RUN mkdir /donnees && chown node:node /donnees
USER node
EXPOSE 3300
CMD ["node", "dist/index.js"]
