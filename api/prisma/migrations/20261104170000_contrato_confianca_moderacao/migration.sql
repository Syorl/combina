-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'MODERACAO_ADVERTENCIA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'CONTRATO_ACEITO';

-- AlterEnum
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'CONTRATO_ACEITO';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_FORNECEDOR_VERIFICADO';

-- CreateTable
CREATE TABLE "contratos" (
    "id" UUID NOT NULL,
    "contratacao_id" UUID NOT NULL,
    "numero" VARCHAR(50) NOT NULL,
    "hash_sha256" VARCHAR(64) NOT NULL,
    "termos" TEXT NOT NULL,
    "aceite_organizador_em" TIMESTAMPTZ(3),
    "aceite_organizador_ip" VARCHAR(45),
    "aceite_organizador_user_agent" VARCHAR(255),
    "aceite_fornecedor_em" TIMESTAMPTZ(3),
    "aceite_fornecedor_ip" VARCHAR(45),
    "aceite_fornecedor_user_agent" VARCHAR(255),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contratos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contratos_contratacao_id_key" ON "contratos"("contratacao_id");

-- CreateIndex
CREATE UNIQUE INDEX "contratos_numero_key" ON "contratos"("numero");

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
