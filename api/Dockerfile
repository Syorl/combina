# --- build: instala tudo, gera o Prisma Client e compila ---
FROM node:24-alpine AS build
WORKDIR /app
# O schema engine do Prisma (usado no migrate deploy) depende do OpenSSL.
RUN apk add --no-cache openssl
ENV PRISMA_HIDE_UPDATE_MESSAGE=1

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

# --- runtime: só o necessário para migrar e servir ---
FROM node:24-alpine
WORKDIR /app
RUN apk add --no-cache openssl fontconfig ttf-dejavu
ENV NODE_ENV=production \
    PRISMA_HIDE_UPDATE_MESSAGE=1

COPY --from=build --chown=node:node /app/package*.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/prisma.config.ts ./
RUN mkdir -p uploads && chown node:node uploads

USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1

# Aplica migrations pendentes antes de subir; com o banco já atualizado é um no-op.
CMD ["npm", "run", "start:prod"]
