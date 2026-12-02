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

exec node dist/main.js
