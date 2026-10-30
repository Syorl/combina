-- CreateEnum
CREATE TYPE "TipoNotificacao" AS ENUM ('SOLICITACAO_RECEBIDA', 'SOLICITACAO_RECUSADA', 'SOLICITACAO_CANCELADA', 'PROPOSTA_RECEBIDA', 'PROPOSTA_ACEITA', 'PROPOSTA_RECUSADA', 'CONTRATACAO_CANCELADA', 'FORNECEDOR_APROVADO', 'FORNECEDOR_REJEITADO', 'FORNECEDOR_SUSPENSO');

-- CreateTable
CREATE TABLE "notificacoes" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "tipo" "TipoNotificacao" NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "mensagem" VARCHAR(500) NOT NULL,
    "link" VARCHAR(255) NOT NULL,
    "lida_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notificacoes_usuario_id_lida_em_criado_em_idx" ON "notificacoes"("usuario_id", "lida_em", "criado_em");

-- AddForeignKey
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
