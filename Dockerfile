# Imagen ligera multi-stage para Google Cloud Run (Always Free - APP_ROLE=web)
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV APP_ROLE=web
ENV MAX_LOCAL_BACKUPS=1

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=builder /app/dist ./dist

EXPOSE 8080
CMD ["node", "--max-old-space-size=384", "--optimize-for-size", "dist/server.cjs"]
