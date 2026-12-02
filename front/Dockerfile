# --- deps + build ---
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci
COPY . .
# A CSP (next.config.ts) é fixada no build: o endereço do socket da API (outra origem) precisa chegar aqui,
# senão o `connect-src` fica só 'self' e o tempo real é bloqueado. Vazio = mesma origem.
# ARG sem padrão: só entra no ambiente do build quando o compose passa (vazio quebraria o new URL do SITE_URL).
ARG SOCKET_URL_PUBLICA
ARG NEXT_PUBLIC_SOCKET_URL
RUN npm run build

# --- runtime: só o bundle standalone ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/saude || exit 1

CMD ["node", "server.js"]
