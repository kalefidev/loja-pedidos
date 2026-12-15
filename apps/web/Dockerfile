# Build a partir da raiz do monorepo: docker build -f apps/web/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/ui/package.json packages/ui/
RUN npm ci -w @loja/web --ignore-scripts --no-audit --no-fund
COPY packages/ui packages/ui
COPY apps/web apps/web
RUN npm run build -w @loja/web

# nginx sem root (porta 8080): serve o SPA e repassa /api para a API.
FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
