#!/bin/sh
# Restaura um backup (.sql.gz) num banco VAZIO.
#   restaurar.sh /backups/diario/eventos-20261030-031500.sql.gz [banco_destino]
# Sem banco_destino usa $PGDATABASE (o do dia a dia, para recuperar um servidor novo com o volume vazio).
# Recusa banco que já tenha tabelas, para nunca sobrescrever dados por engano.
set -eu
[ -f /etc/backup.env ] && . /etc/backup.env

ARQUIVO="${1:?uso: restaurar.sh arquivo.sql.gz [banco_destino]}"
DESTINO="${2:-$PGDATABASE}"
[ -f "$ARQUIVO" ] || { echo "arquivo não encontrado: $ARQUIVO" >&2; exit 1; }
gzip -t "$ARQUIVO" || { echo "arquivo corrompido: $ARQUIVO" >&2; exit 1; }

EXISTE=$(psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$DESTINO'")
if [ -z "$EXISTE" ]; then
  psql -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"$DESTINO\""
fi

TABELAS=$(psql -d "$DESTINO" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
if [ "$TABELAS" != "0" ]; then
  echo "recusado: o banco \"$DESTINO\" já tem $TABELAS tabelas. Restaure num banco vazio." >&2
  exit 1
fi

gunzip -c "$ARQUIVO" | psql -d "$DESTINO" -v ON_ERROR_STOP=1 -q -o /dev/null
echo "restauração concluída em \"$DESTINO\": $(psql -d "$DESTINO" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'") tabelas"
