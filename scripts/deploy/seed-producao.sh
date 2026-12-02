#!/usr/bin/env bash
# Popula o banco de produção com os dados e contas de demonstração para a apresentação.
# Exige confirmação explícita (CONFIRMAR_SEED_PRODUCAO=SIM) e SEED_SENHA (>= 12 caracteres).
# Quando ARMAZENAMENTO=gcs e GCS_BUCKET estão definidos, as logos, capas e avatares de demo
# são enviados diretamente para o bucket do Cloud Storage.
#
# Modos:
#   MODO=local (padrão): roda localmente contra o banco remoto (precisa de ADC se ARMAZENAMENTO=gcs).
#   MODO=job:            roda como Cloud Run Job usando a conta de serviço do GCP.

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MODO="${MODO:-local}"

if [[ "${CONFIRMAR_SEED_PRODUCAO:-}" != "SIM" ]]; then
  echo "Bloqueado por segurança: este script recria as contas @exemplo.combina.dev no banco alvo." >&2
  echo "Para confirmar, execute com CONFIRMAR_SEED_PRODUCAO=SIM." >&2
  exit 1
fi

if [[ "${MODO}" == "local" ]]; then
  : "${DATABASE_URL:?Defina DATABASE_URL apontando para o banco de produção (com sslmode=require)}"
  : "${SEED_SENHA:?Defina SEED_SENHA (mínimo 12 caracteres) para as contas de demonstração}"

  if [[ "${#SEED_SENHA}" -lt 12 ]]; then
    echo "Erro: SEED_SENHA precisa ter pelo menos 12 caracteres." >&2
    exit 1
  fi

  ARMAZENAMENTO="${ARMAZENAMENTO:-gcs}"
  if [[ "${ARMAZENAMENTO}" == "gcs" ]]; then
    : "${GCS_BUCKET:?Com ARMAZENAMENTO=gcs, defina GCS_BUCKET para enviar as imagens de demo ao Cloud Storage}"
  elif [[ "${ARMAZENAMENTO}" == "s3" ]]; then
    : "${S3_ENDPOINT:?Com ARMAZENAMENTO=s3, defina S3_ENDPOINT}"
    : "${S3_REGIAO:?Com ARMAZENAMENTO=s3, defina S3_REGIAO}"
    : "${S3_BUCKET:?Com ARMAZENAMENTO=s3, defina S3_BUCKET}"
    : "${S3_ACCESS_KEY_ID:?Com ARMAZENAMENTO=s3, defina S3_ACCESS_KEY_ID}"
    : "${S3_SECRET_ACCESS_KEY:?Com ARMAZENAMENTO=s3, defina S3_SECRET_ACCESS_KEY}"
  fi

  echo "==> 1/2 Garantindo migrations e municípios..."
  "${RAIZ}/scripts/deploy/migrar.sh"

  echo "==> 2/2 Executando seed de demonstração (ARMAZENAMENTO=${ARMAZENAMENTO})..."
  (
    cd "${RAIZ}/api"
    ARMAZENAMENTO="${ARMAZENAMENTO}" \
    GCS_BUCKET="${GCS_BUCKET:-}" \
    GCS_PREFIXO="${GCS_PREFIXO:-uploads}" \
    S3_ENDPOINT="${S3_ENDPOINT:-}" \
    S3_REGIAO="${S3_REGIAO:-}" \
    S3_BUCKET="${S3_BUCKET:-}" \
    S3_PREFIXO="${S3_PREFIXO:-uploads}" \
    S3_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:-}" \
    S3_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:-}" \
    S3_FORCE_PATH_STYLE="${S3_FORCE_PATH_STYLE:-true}" \
    npm run seed:demo
  )

  echo "Seed de apresentação concluído."
  exit 0
fi

if [[ "${MODO}" == "job" ]]; then
  : "${GCP_PROJECT_ID:?Defina GCP_PROJECT_ID}"
  : "${GCS_BUCKET:?Defina GCS_BUCKET}"
  GCP_REGION="${GCP_REGION:-us-central1}"
  AR_REPO="${AR_REPO:-combina}"
  SERVICE_NAME="${SERVICE_NAME:-combina-api}"
  IMAGE_TAG="${IMAGE_TAG:-latest}"
  JOB_NAME="${JOB_NAME:-combina-seed-demo}"
  SERVICE_ACCOUNT="${SERVICE_ACCOUNT:-}"
  GCS_PREFIXO="${GCS_PREFIXO:-uploads}"
  IMAGE="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/${AR_REPO}/${SERVICE_NAME}:${IMAGE_TAG}"

  JOB_ARGS=(
    run jobs deploy "${JOB_NAME}"
    --project="${GCP_PROJECT_ID}"
    --region="${GCP_REGION}"
    --image="${IMAGE}"
    --command=node
    --args=dist/scripts/seed-demo.js
    --tasks=1
    --max-retries=0
    --task-timeout=900
    --memory=1Gi
    --set-env-vars="NODE_ENV=production,ARMAZENAMENTO=gcs,GCS_BUCKET=${GCS_BUCKET},GCS_PREFIXO=${GCS_PREFIXO}"
    --set-secrets="DATABASE_URL=COMBINA_DATABASE_URL:latest,SEED_SENHA=COMBINA_SEED_SENHA:latest"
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
