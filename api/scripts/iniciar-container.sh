#!/bin/sh
set -eu

if [ "${MIGRAR_NO_BOOT:-0}" = "1" ]; then
  if [ -n "${DIRECT_URL:-}" ]; then
    echo "[boot] Aplicando migrations pendentes via DIRECT_URL (MIGRAR_NO_BOOT=1)..."
  else
    echo "[boot] Aplicando migrations pendentes via DATABASE_URL (MIGRAR_NO_BOOT=1)..."
  fi
  ./node_modules/.bin/prisma migrate deploy
  echo "[boot] Garantindo municípios carregados..."
  node dist/scripts/seed-municipios.js
fi

# Com armazenamento local (ex.: Render grátis, disco efêmero), repõe as fotos da carga de demonstração
# sem sobrescrever o que já existe.
if [ "${ARMAZENAMENTO:-local}" = "local" ] && [ -d ./demo-uploads ]; then
  DESTINO="${UPLOADS_DIR:-/app/uploads}"
  mkdir -p "$DESTINO"
  cp -rn ./demo-uploads/* "$DESTINO"/ 2>/dev/null || true
  echo "[boot] Fotos de demonstração disponíveis em $DESTINO"
fi

exec node dist/main.js
