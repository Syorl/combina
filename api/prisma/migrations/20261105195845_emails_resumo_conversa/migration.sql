-- DropForeignKey
ALTER TABLE "eventos" DROP CONSTRAINT "eventos_municipio_id_fkey";

-- AlterTable
ALTER TABLE "comunicados" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "destaques_home" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "execucoes_rotina" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ocorrencias" ALTER COLUMN "atualizado_em" DROP DEFAULT;

-- AlterTable
ALTER TABLE "pacotes" ALTER COLUMN "atualizado_em" DROP DEFAULT;

-- AlterTable
ALTER TABLE "pedidos_lgpd" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "preferencias_notificacao" ALTER COLUMN "atualizado_em" DROP DEFAULT;

-- AlterTable
ALTER TABLE "solicitacoes_mudanca_data" ALTER COLUMN "atualizado_em" DROP DEFAULT;

-- AlterTable
ALTER TABLE "verificacoes_fornecedor" ALTER COLUMN "atualizado_em" DROP DEFAULT;

-- CreateTable
CREATE TABLE "emails_resumo_conversa" (
    "id" UUID NOT NULL,
    "solicitacao_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "ultimo_envio_em" TIMESTAMPTZ(3) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emails_resumo_conversa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "emails_resumo_conversa_usuario_id_idx" ON "emails_resumo_conversa"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "emails_resumo_conversa_solicitacao_id_usuario_id_key" ON "emails_resumo_conversa"("solicitacao_id", "usuario_id");

-- CreateIndex
CREATE INDEX "eventos_status_idx" ON "eventos"("status");

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_municipio_id_fkey" FOREIGN KEY ("municipio_id") REFERENCES "municipios"("codigo_ibge") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emails_resumo_conversa" ADD CONSTRAINT "emails_resumo_conversa_solicitacao_id_fkey" FOREIGN KEY ("solicitacao_id") REFERENCES "solicitacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emails_resumo_conversa" ADD CONSTRAINT "emails_resumo_conversa_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
