#!/usr/bin/env bash
# Constrói a imagem da API via Cloud Build e publica no Cloud Run.
# Uso: veja docs/deploy-firebase.md (Passo 6).
# Não armazene segredos neste arquivo — eles vêm do Cloud Secret Manager.

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

: "${GCP_PROJECT_ID:?Defina GCP_PROJECT_ID (ID do projeto Firebase/GCP)}"
: "${FRONT_URL:?Defina FRONT_URL (ex.: https://combina-front--SEU-PROJETO.us-central1.hosted.app)}"
: "${GCS_BUCKET:?Defina GCS_BUCKET (bucket do Firebase/Cloud Storage para uploads)}"

GCP_REGION="${GCP_REGION:-us-central1}"
AR_REPO="${AR_REPO:-combina}"
SERVICE_NAME="${SERVICE_NAME:-combina-api}"
SERVICE_ACCOUNT="${SERVICE_ACCOUNT:-}"
IMAGE_TAG="${IMAGE_TAG:-$(git -C "$RAIZ" rev-parse --short HEAD 2>/dev/null || date +%Y%m%d%H%M%S)}"
IMAGE="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:${IMAGE_TAG}"

CORS_ORIGENS_EXTRAS="${CORS_ORIGENS_EXTRAS:-}"
GCS_PREFIXO="${GCS_PREFIXO:-uploads}"
EMAIL_MODO="${EMAIL_MODO:-simulado}"
SMTP_HOST="${SMTP_HOST:-}"
SMTP_PORT="${SMTP_PORT:-587}"
SMTP_USUARIO="${SMTP_USUARIO:-}"
SMTP_REMETENTE="${SMTP_REMETENTE:-}"
SMTP_SEGURO="${SMTP_SEGURO:-false}"
VAPID_PUBLICA="${VAPID_PUBLICA:-}"
VAPID_ASSUNTO="${VAPID_ASSUNTO:-}"
MODO_APRESENTACAO="${MODO_APRESENTACAO:-0}"
DEMO_HABILITADA="${DEMO_HABILITADA:-false}"
AGORA_DEMO="${AGORA_DEMO:-0}"
MAX_INSTANCES="${MAX_INSTANCES:-1}"

echo "==> 1/2 Construindo imagem da API (${IMAGE})..."
gcloud builds submit \
  --project="${GCP_PROJECT_ID}" \
  --config="${RAIZ}/api/cloudbuild.yaml" \
  --substitutions="_REGIAO=${GCP_REGION},_REPOSITORIO=${AR_REPO},_IMAGEM=${SERVICE_NAME},_TAG=${IMAGE_TAG}" \
  "${RAIZ}/api"

# Usa delimitador alternativo (^|^) para aceitar vírgulas em CORS_ORIGENS_EXTRAS e SMTP_REMETENTE.
ENV_LIST=(
  "NODE_ENV=production"
  "TRUST_PROXY=cloudrun"
  "FRONT_URL=${FRONT_URL}"
  "ARMAZENAMENTO=gcs"
  "GCS_BUCKET=${GCS_BUCKET}"
  "GCS_PREFIXO=${GCS_PREFIXO}"
  "EMAIL_MODO=${EMAIL_MODO}"
  "PAGAMENTO_MODO=simulado"
  "JWT_EXPIRES_IN=1d"
  "DEMO_HABILITADA=${DEMO_HABILITADA}"
  "AGORA_DEMO=${AGORA_DEMO}"
)

if [[ -n "${CORS_ORIGENS_EXTRAS}" ]]; then
  ENV_LIST+=("CORS_ORIGENS_EXTRAS=${CORS_ORIGENS_EXTRAS}")
fi

if [[ "${EMAIL_MODO}" == "smtp" ]]; then
  : "${SMTP_HOST:?EMAIL_MODO=smtp exige SMTP_HOST}"
  : "${SMTP_REMETENTE:?EMAIL_MODO=smtp exige SMTP_REMETENTE}"
  ENV_LIST+=(
    "SMTP_HOST=${SMTP_HOST}"
    "SMTP_PORT=${SMTP_PORT}"
    "SMTP_REMETENTE=${SMTP_REMETENTE}"
    "SMTP_SEGURO=${SMTP_SEGURO}"
  )
  if [[ -n "${SMTP_USUARIO}" ]]; then
    ENV_LIST+=("SMTP_USUARIO=${SMTP_USUARIO}")
  fi
fi

if [[ -n "${VAPID_PUBLICA}" && -n "${VAPID_ASSUNTO}" ]]; then
  ENV_LIST+=("VAPID_PUBLICA=${VAPID_PUBLICA}" "VAPID_ASSUNTO=${VAPID_ASSUNTO}")
fi

if [[ "${MODO_APRESENTACAO}" == "1" ]]; then
  ENV_LIST+=(
    "THROTTLE_GLOBAL_LIMITE=2000"
    "THROTTLE_AUTH_IP_LIMITE=600"
    "THROTTLE_INTERNO_FATOR=50"
  )
fi

SECRETS_LIST=(
  "DATABASE_URL=COMBINA_DATABASE_URL:latest"
  "JWT_SECRET=COMBINA_JWT_SECRET:latest"
  "INTERNO_SEGREDO=COMBINA_INTERNO_SEGREDO:latest"
)

if [[ "${EMAIL_MODO}" == "smtp" && -n "${SMTP_USUARIO}" ]]; then
  SECRETS_LIST+=("SMTP_SENHA=COMBINA_SMTP_SENHA:latest")
fi

if [[ -n "${VAPID_PUBLICA}" && -n "${VAPID_ASSUNTO}" ]]; then
  SECRETS_LIST+=("VAPID_PRIVADA=COMBINA_VAPID_PRIVADA:latest")
fi

ENV_STRING="^|^$(IFS='|'; echo "${ENV_LIST[*]}")"
SECRETS_STRING="$(IFS=','; echo "${SECRETS_LIST[*]}")"

DEPLOY_ARGS=(
  run deploy "${SERVICE_NAME}"
  --project="${GCP_PROJECT_ID}"
  --region="${GCP_REGION}"
  --image="${IMAGE}"
  --platform=managed
  --allow-unauthenticated
  --port=4000
  --command=node
  --args=dist/main.js
  --cpu=1
  --memory=512Mi
  --min-instances=0
  --max-instances="${MAX_INSTANCES}"
  --concurrency=80
  --timeout=3600
  --session-affinity
  --set-env-vars="${ENV_STRING}"
  --set-secrets="${SECRETS_STRING}"
)

if [[ -n "${SERVICE_ACCOUNT}" ]]; then
  DEPLOY_ARGS+=(--service-account="${SERVICE_ACCOUNT}")
fi

echo "==> 2/2 Publicando serviço Cloud Run ${SERVICE_NAME} em ${GCP_REGION}..."
gcloud "${DEPLOY_ARGS[@]}"

URL="$(gcloud run services describe "${SERVICE_NAME}" \
  --project="${GCP_PROJECT_ID}" \
  --region="${GCP_REGION}" \
  --format='value(status.url)')"

echo ""
echo "API publicada em: ${URL}"
echo "Teste de saúde:   curl -s ${URL}/saude"
