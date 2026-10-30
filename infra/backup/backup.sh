#!/bin/sh
# Backup do banco: pg_dump compactado em /backups/diario; aos domingos copia para /backups/semanal.
# Retenção: 7 diários + 4 semanais.
set -eu
[ -f /etc/backup.env ] && . /etc/backup.env

DIR=/backups
mkdir -p "$DIR/diario" "$DIR/semanal"
CARIMBO=$(date +%Y%m%d-%H%M%S)
ARQ="$DIR/diario/${PGDATABASE}-${CARIMBO}.sql.gz"

# --no-owner/--no-privileges: o dump restaura em qualquer banco/usuário.
pg_dump --no-owner --no-privileges | gzip -9 > "$ARQ.parcial"
gzip -t "$ARQ.parcial"                 # confere a integridade do arquivo
[ -s "$ARQ.parcial" ] || { echo "backup: arquivo vazio" >&2; rm -f "$ARQ.parcial"; exit 1; }
mv "$ARQ.parcial" "$ARQ"
echo "backup: criado $ARQ ($(du -h "$ARQ" | cut -f1))"

if [ "$(date +%u)" = "7" ]; then
  cp "$ARQ" "$DIR/semanal/$(basename "$ARQ")"
  echo "backup: cópia semanal criada"
fi

# Retenção (os mais novos primeiro; apaga o que passar do limite).
ls -1t "$DIR"/diario/*.sql.gz 2>/dev/null | tail -n +8 | xargs -r rm -f
ls -1t "$DIR"/semanal/*.sql.gz 2>/dev/null | tail -n +5 | xargs -r rm -f
