#!/bin/sh
# Primeira emissão do certificado Let's Encrypt (HTTP-01). Rode UMA vez, depois que o DNS do domínio
# já aponta para este servidor e as portas 80/443 estão abertas.
#   ./scripts/prod/primeira-emissao.sh            # certificado real
#   STAGING=1 ./scripts/prod/primeira-emissao.sh  # ensaio no ambiente de testes da Let's Encrypt (sem limite de emissões)
set -eu

cd "$(dirname "$0")/../.."
[ -f .env.prod ] || { echo "falta o .env.prod (copie de .env.prod.example)" >&2; exit 1; }
# shellcheck disable=SC1091
. ./.env.prod
: "${DOMINIO:?}" "${EMAIL_LETSENCRYPT:?}"

COMPOSE="docker compose --env-file .env.prod -f docker-compose.prod.yml"

echo ">> subindo o nginx (com certificado provisório)"
$COMPOSE up -d --build nginx

echo ">> pedindo o certificado de ${DOMINIO}"
EXTRA=""
[ "${STAGING:-0}" = "1" ] && EXTRA="--staging"
# shellcheck disable=SC2086
$COMPOSE run --rm --entrypoint certbot certbot certonly --webroot -w /var/www/certbot \
  -d "$DOMINIO" --email "$EMAIL_LETSENCRYPT" --agree-tos --no-eff-email --non-interactive $EXTRA

echo ">> trocando para o certificado novo"
$COMPOSE exec nginx /usr/local/bin/escolher-cert.sh
$COMPOSE exec nginx nginx -s reload

echo ">> pronto. A renovação é automática (container certbot)."
[ "${STAGING:-0}" = "1" ] && echo "   (certificado de TESTE: rode de novo sem STAGING=1 e apague antes: docker compose ... run --rm --entrypoint certbot certbot delete --cert-name ${DOMINIO})"
