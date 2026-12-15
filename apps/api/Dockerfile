# Build a partir da raiz do monorepo: docker build -f apps/api/Dockerfile .
FROM node:24-alpine AS base
WORKDIR /app
# npm ci precisa ver todos os workspaces do lockfile, mesmo instalando só a API.
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/ui/package.json packages/ui/
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma

# Dependências completas (o postinstall gera o client do Prisma) + compilação.
# O compose também usa este estágio para rodar migrations e seed.
FROM base AS build
RUN npm ci -w @loja/api --no-audit --no-fund
COPY apps/api/tsconfig.json apps/api/tsconfig.build.json apps/api/
COPY apps/api/src apps/api/src
RUN npm run build -w @loja/api

# Imagem final: só dependências de produção e o JS compilado, sem rodar como root.
FROM base AS runtime
ENV NODE_ENV=production
RUN npm ci -w @loja/api --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
