-- CreateEnum
CREATE TYPE "StatusSolicitacao" AS ENUM ('PENDENTE', 'RESPONDIDA', 'RECUSADA', 'CANCELADA', 'CONTRATADA');

-- CreateEnum
CREATE TYPE "StatusProposta" AS ENUM ('ENVIADA', 'ACEITA', 'RECUSADA', 'SUBSTITUIDA');

-- CreateEnum
CREATE TYPE "StatusContratacao" AS ENUM ('ATIVA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoPagamento" AS ENUM ('PAGAMENTO', 'REEMBOLSO');

-- CreateEnum
CREATE TYPE "StatusPagamento" AS ENUM ('PAGO');

-- CreateEnum
CREATE TYPE "ModoPagamento" AS ENUM ('SIMULADO');

-- CreateTable
CREATE TABLE "solicitacoes" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "servico_id" UUID,
    "mensagem" TEXT NOT NULL,
    "status" "StatusSolicitacao" NOT NULL DEFAULT 'PENDENTE',
    "motivo_recusa" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "solicitacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "propostas" (
    "id" UUID NOT NULL,
    "solicitacao_id" UUID NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "descricao" TEXT NOT NULL,
    "valida_ate" TIMESTAMPTZ(3) NOT NULL,
    "status" "StatusProposta" NOT NULL DEFAULT 'ENVIADA',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "propostas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contratacoes" (
    "id" UUID NOT NULL,
    "proposta_id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "status" "StatusContratacao" NOT NULL DEFAULT 'ATIVA',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contratacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamentos" (
    "id" UUID NOT NULL,
    "contratacao_id" UUID NOT NULL,
    "tipo" "TipoPagamento" NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "status" "StatusPagamento" NOT NULL DEFAULT 'PAGO',
    "modo" "ModoPagamento" NOT NULL DEFAULT 'SIMULADO',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "solicitacoes_perfil_fornecedor_id_status_idx" ON "solicitacoes"("perfil_fornecedor_id", "status");

-- CreateIndex
CREATE INDEX "solicitacoes_evento_id_idx" ON "solicitacoes"("evento_id");

-- CreateIndex
CREATE INDEX "propostas_solicitacao_id_idx" ON "propostas"("solicitacao_id");

-- CreateIndex
CREATE UNIQUE INDEX "contratacoes_proposta_id_key" ON "contratacoes"("proposta_id");

-- CreateIndex
CREATE INDEX "contratacoes_evento_id_idx" ON "contratacoes"("evento_id");

-- CreateIndex
CREATE INDEX "contratacoes_perfil_fornecedor_id_idx" ON "contratacoes"("perfil_fornecedor_id");

-- CreateIndex
CREATE INDEX "pagamentos_contratacao_id_idx" ON "pagamentos"("contratacao_id");

-- AddForeignKey
ALTER TABLE "solicitacoes" ADD CONSTRAINT "solicitacoes_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacoes" ADD CONSTRAINT "solicitacoes_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacoes" ADD CONSTRAINT "solicitacoes_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propostas" ADD CONSTRAINT "propostas_solicitacao_id_fkey" FOREIGN KEY ("solicitacao_id") REFERENCES "solicitacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratacoes" ADD CONSTRAINT "contratacoes_proposta_id_fkey" FOREIGN KEY ("proposta_id") REFERENCES "propostas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratacoes" ADD CONSTRAINT "contratacoes_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratacoes" ADD CONSTRAINT "contratacoes_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
