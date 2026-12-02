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
    PRISMA_HIDE_UPDATE_MESSAGE=1 \
    NODE_OPTIONS="--max-old-space-size=320"

COPY --from=build --chown=node:node /app/package*.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/prisma.config.ts ./
COPY --from=build --chown=node:node /app/scripts/iniciar-container.sh ./scripts/iniciar-container.sh
# Fotos da carga de demonstração (logos e avatares do seed). Copiadas para uploads/ no boot com ARMAZENAMENTO=local.
COPY --from=build --chown=node:node /app/demo-uploads ./demo-uploads
RUN sed -i 's/\r$//' ./scripts/iniciar-container.sh && chmod +x ./scripts/iniciar-container.sh && \
    mkdir -p uploads && chown node:node uploads

USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-4000}/saude" || exit 1

# Aplica migrations pendentes (via DIRECT_URL quando definida) só se MIGRAR_NO_BOOT=1; depois sobe a API.
CMD ["/app/scripts/iniciar-container.sh"]
