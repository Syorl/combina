-- AlterEnum
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'SESSAO_ENCERRADA';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'EMAIL_TROCA_SOLICITADA';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'EMAIL_ALTERADO';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'FOTO_PERFIL_ATUALIZADA';

-- CreateTable
CREATE TABLE "sessoes_usuario" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "dispositivo" VARCHAR(80) NOT NULL,
    "ip_mascarado" VARCHAR(45),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultima_atividade_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revogada_em" TIMESTAMPTZ(3),

    CONSTRAINT "sessoes_usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trocas_email" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "novo_email" VARCHAR(254) NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "usado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trocas_email_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sessoes_usuario_usuario_id_criado_em_idx" ON "sessoes_usuario"("usuario_id", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "trocas_email_token_hash_key" ON "trocas_email"("token_hash");

-- CreateIndex
CREATE INDEX "trocas_email_usuario_id_idx" ON "trocas_email"("usuario_id");

-- AddForeignKey
ALTER TABLE "sessoes_usuario" ADD CONSTRAINT "sessoes_usuario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trocas_email" ADD CONSTRAINT "trocas_email_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
