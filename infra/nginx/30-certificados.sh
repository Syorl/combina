#!/bin/sh
# Roda antes do nginx subir: escolhe o certificado e deixa um laço em segundo plano que, a cada 6 h,
# reavalia o certificado (pega as renovações do certbot) e manda o nginx recarregar.
set -eu

/usr/local/bin/escolher-cert.sh

(
  while :; do
    sleep 6h
    /usr/local/bin/escolher-cert.sh || true
    nginx -s reload || true
  done
) >/dev/null 2>&1 &
