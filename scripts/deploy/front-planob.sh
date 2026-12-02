#!/usr/bin/env bash
# Plano B para o front (caso o Firebase App Hosting apresente incompatibilidade com o Next.js 16):
# publica `front/Dockerfile` no Cloud Run e faz rewrite via Firebase Hosting (`firebase.planob.json`).
# Atenção: no Firebase Hosting clássico, o único cookie repassado ao backend é `__session`
# (por isso definimos COOKIE_SESSAO_NOME=__session abaixo).

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

: "${GCP_PROJECT_ID:?Defina GCP_PROJECT_ID}"
: "${API_URL_PUBLICA:?Defina API_URL_PUBLICA (ex.: https://combina-api-SEU_HASH-uc.a.run.app)}"
: "${SITE_URL:?Defina SITE_URL (ex.: https://SEU-PROJETO.web.app)}"

GCP_REGION="${GCP_REGION:-us-central1}"
AR_REPO="${AR_REPO:-combina}"
SERVICE_NAME="${SERVICE_NAME:-combina-front}"
IMAGE_TAG="${IMAGE_TAG:-$(git -C "$RAIZ" rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}"
IMAGE="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:${IMAGE_TAG}"

echo "==> 1/3 Construindo imagem do front (${IMAGE})..."
gcloud builds submit \
  --project="${GCP_PROJECT_ID}" \
  --tag="${IMAGE}" \
  "${RAIZ}/front"

echo "==> 2/3 Publicando serviço Cloud Run ${SERVICE_NAME}..."
gcloud run deploy "${SERVICE_NAME}" \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --image="${IMAGE}" \
  --platform=managed \
  --allow-unauthenticated \
  --port=3000 \
  --cpu=1 \
  --memory=512Mi \
  --min-instances=0 \
  --max-instances=4 \
  --concurrency=80 \
  --set-env-vars="NODE_ENV=production,API_URL_INTERNA=${API_URL_PUBLICA},SOCKET_URL_PUBLICA=${API_URL_PUBLICA},NEXT_PUBLIC_SOCKET_URL=${API_URL_PUBLICA},SITE_URL=${SITE_URL},COOKIE_SEGURO=true,COOKIE_SESSAO_NOME=__session" \
  --set-secrets="INTERNO_SEGREDO=COMBINA_INTERNO_SEGREDO:latest"

echo "==> 3/3 Publicando rewrite no Firebase Hosting (firebase.planob.json)..."
(
  cd "${RAIZ}"
  firebase deploy --only hosting --config firebase.planob.json --project "${GCP_PROJECT_ID}"
)

echo ""
echo "Plano B publicado em: ${SITE_URL}"
