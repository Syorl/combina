#!/bin/sh
# Agenda o backup diário (BACKUP_HORA=HH:MM, no fuso TZ do container) e mantém o cron em primeiro plano.
set -eu

HORA="${BACKUP_HORA:-03:15}"
case "$HORA" in
  [0-2][0-9]:[0-5][0-9]) ;;
  *) echo "BACKUP_HORA inválida: $HORA (use HH:MM)" >&2; exit 1 ;;
esac
H="${HORA%%:*}"; M="${HORA##*:}"

# O cron não herda o ambiente com segurança: grava as variáveis do Postgres para o script carregar.
{
  echo "export PGHOST='${PGHOST:-database}'"
  echo "export PGUSER='${PGUSER}'"
  echo "export PGPASSWORD='${PGPASSWORD}'"
  echo "export PGDATABASE='${PGDATABASE}'"
} > /etc/backup.env
chmod 600 /etc/backup.env

MIN=$(expr "$M" + 0)
HOR=$(expr "$H" + 0)
echo "$MIN $HOR * * * /usr/local/bin/backup.sh >> /proc/1/fd/1 2>&1" > /etc/crontabs/root

echo "backup: agendado para ${HORA} (TZ=${TZ:-UTC}); pasta /backups"
exec crond -f -l 8
