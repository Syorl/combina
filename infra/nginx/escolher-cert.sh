#!/bin/sh
# Aponta /etc/nginx/ssl/{fullchain,privkey}.pem para o certificado do Let's Encrypt, se existir;
# senão gera (uma vez) um autoassinado provisório para o nginx conseguir subir e responder ao desafio HTTP-01.
set -eu

DESTINO=/etc/nginx/ssl
REAL="/etc/letsencrypt/live/${DOMINIO}"

mkdir -p "$DESTINO"

if [ -f "$REAL/fullchain.pem" ] && [ -f "$REAL/privkey.pem" ]; then
  ln -sf "$REAL/fullchain.pem" "$DESTINO/fullchain.pem"
  ln -sf "$REAL/privkey.pem" "$DESTINO/privkey.pem"
  echo "nginx: usando o certificado do Let's Encrypt para ${DOMINIO}"
else
  if [ ! -f "$DESTINO/provisorio.pem" ]; then
    openssl req -x509 -nodes -newkey rsa:2048 -days 30 -subj "/CN=${DOMINIO}" \
      -addext "subjectAltName=DNS:${DOMINIO}" \
      -keyout "$DESTINO/provisorio.key" -out "$DESTINO/provisorio.pem" 2>/dev/null
  fi
  ln -sf "$DESTINO/provisorio.pem" "$DESTINO/fullchain.pem"
  ln -sf "$DESTINO/provisorio.key" "$DESTINO/privkey.pem"
  echo "nginx: AVISO: certificado autoassinado provisório para ${DOMINIO} (emita o real: docs/deploy.md)"
fi
