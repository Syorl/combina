#!/usr/bin/env bash
# Aplica migrations do Prisma e popula municípios (idempotente).
# Modos:
#   MODO=local (padrão): executa a partir de api/ usando DIRECT_URL (ou DATABASE_URL).
#   MODO=job:            cria/atualiza e executa um Cloud Run Job usando a imagem publicada da API.

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MODO="${MODO:-local}"

if [[ "${MODO}" == "local" ]]; then
  URL_MIGRACAO="${DIRECT_URL:-${DATABASE_URL:-}}"
  if [[ -z "${URL_MIGRACAO}" ]]; then
    echo "Erro: defina DIRECT_URL (recomendado no Neon, sem pooler) ou DATABASE_URL." >&2
    exit 1
  fi

  echo "==> Aplicando migrations (prisma migrate deploy)..."
  (
    cd "${RAIZ}/api"
    npx prisma migrate deploy
  )

  echo "==> Compilando e executando seed de municípios..."
  (
    cd "${RAIZ}/api"
    npm run build
    DATABASE_URL="${URL_MIGRACAO}" npm run seed:municipios
  )

  echo "Migrations e municípios concluídos."
  exit 0
fi

if [[ "${MODO}" == "job" ]]; then
  : "${GCP_PROJECT_ID:?Defina GCP_PROJECT_ID}"
  GCP_REGION="${GCP_REGION:-us-central1}"
  AR_REPO="${AR_REPO:-combina}"
  SERVICE_NAME="${SERVICE_NAME:-combina-api}"
  IMAGE_TAG="${IMAGE_TAG:-latest}"
  JOB_NAME="${JOB_NAME:-combina-migrar}"
  SERVICE_ACCOUNT="${SERVICE_ACCOUNT:-}"
  IMAGE="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:${IMAGE_TAG}"

  JOB_ARGS=(
    run jobs deploy "${JOB_NAME}"
    --project="${GCP_PROJECT_ID}"
    --region="${GCP_REGION}"
    --image="${IMAGE}"
    --command=sh
    --args="-c,npx prisma migrate deploy && node dist/scripts/seed-municipios.js"
    --tasks=1
    --max-retries=0
    --task-timeout=600
    --memory=512Mi
    --set-secrets="DATABASE_URL=COMBINA_DATABASE_URL:latest,DIRECT_URL=COMBINA_DIRECT_URL:latest"
  )

  if [[ -n "${SERVICE_ACCOUNT}" ]]; then
    JOB_ARGS+=(--service-account="${SERVICE_ACCOUNT}")
  fi

  echo "==> Atualizando Cloud Run Job ${JOB_NAME}..."
  gcloud "${JOB_ARGS[@]}"

  echo "==> Executando Cloud Run Job ${JOB_NAME}..."
  gcloud run jobs execute "${JOB_NAME}" \
    --project="${GCP_PROJECT_ID}" \
    --region="${GCP_REGION}" \
    --wait

  echo "Job ${JOB_NAME} concluído."
  exit 0
fi

echo "MODO inválido: ${MODO}. Use 'local' ou 'job'." >&2
exit 1
