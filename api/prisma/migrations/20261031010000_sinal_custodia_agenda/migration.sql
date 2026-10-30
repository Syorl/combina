-- CreateSequence
CREATE SEQUENCE IF NOT EXISTS recibo_cmb_seq START WITH 1 INCREMENT BY 1;

-- CreateEnum
CREATE TYPE "FormaPagamento" AS ENUM ('PIX', 'CARTAO');

-- AlterEnum
ALTER TYPE "StatusContratacao" ADD VALUE 'PRE_RESERVADA';
ALTER TYPE "StatusContratacao" ADD VALUE 'EXPIRADA';

-- AlterEnum
ALTER TYPE "StatusPagamento" ADD VALUE 'EM_CUSTODIA';
ALTER TYPE "StatusPagamento" ADD VALUE 'REPASSADO';
ALTER TYPE "StatusPagamento" ADD VALUE 'REEMBOLSADO';

-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE 'PRE_RESERVA_EXPIRADA';
ALTER TYPE "TipoNotificacao" ADD VALUE 'SINAL_PAGO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'SALDO_A_VENCER';
ALTER TYPE "TipoNotificacao" ADD VALUE 'SALDO_PAGO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'REPASSE_LIBERADO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'CREDITO_RECEBIDO';

-- AlterEnum
ALTER TYPE "TipoPagamento" ADD VALUE 'SINAL';
ALTER TYPE "TipoPagamento" ADD VALUE 'SALDO';

-- AlterTable
ALTER TABLE "contratacoes" ADD COLUMN     "credito_usado" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "percentual_sinal" INTEGER NOT NULL DEFAULT 40,
ADD COLUMN     "pre_reserva_expira_em" TIMESTAMPTZ(3),
ADD COLUMN     "recibo_saldo" VARCHAR(20),
ADD COLUMN     "recibo_sinal" VARCHAR(20),
ADD COLUMN     "repassado_em" TIMESTAMPTZ(3),
ADD COLUMN     "saldo_pago_em" TIMESTAMPTZ(3),
ADD COLUMN     "saldo_restante" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "saldo_vence_em" TIMESTAMPTZ(3),
ADD COLUMN     "sinal_pago_em" TIMESTAMPTZ(3),
ADD COLUMN     "valor_sinal" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "pagamentos" ADD COLUMN     "forma" "FormaPagamento",
ADD COLUMN     "recibo" VARCHAR(20),
ADD COLUMN     "repassado_em" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "perfis_fornecedor" ADD COLUMN     "capacidade_por_dia" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "disponivel_hoje" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "propostas" ADD COLUMN     "percentual_sinal" INTEGER NOT NULL DEFAULT 40,
ADD COLUMN     "saldo_restante" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "valor_sinal" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- Backfill de valores de sinal para propostas e contratações existentes
UPDATE "propostas" SET "valor_sinal" = ROUND("valor" * 0.40, 2), "saldo_restante" = "valor" - ROUND("valor" * 0.40, 2) WHERE "valor_sinal" = 0;
UPDATE "contratacoes" SET "valor_sinal" = ROUND("valor" * 0.40, 2), "saldo_restante" = "valor" - ROUND("valor" * 0.40, 2) WHERE "valor_sinal" = 0;

-- CreateTable
CREATE TABLE "bloqueios_agenda" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "data_inicio" DATE NOT NULL,
    "data_fim" DATE NOT NULL,
    "motivo" VARCHAR(255),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bloqueios_agenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creditos_organizador" (
    "id" UUID NOT NULL,
    "organizador_id" UUID NOT NULL,
    "contratacao_origem_id" UUID,
    "contratacao_uso_id" UUID,
    "valor" DECIMAL(12,2) NOT NULL,
    "saldo" DECIMAL(12,2) NOT NULL,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "usado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "creditos_organizador_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bloqueios_agenda_perfil_fornecedor_id_data_inicio_data_fim_idx" ON "bloqueios_agenda"("perfil_fornecedor_id", "data_inicio", "data_fim");

-- CreateIndex
CREATE INDEX "creditos_organizador_organizador_id_idx" ON "creditos_organizador"("organizador_id");

-- CreateIndex
CREATE INDEX "contratacoes_status_pre_reserva_expira_em_idx" ON "contratacoes"("status", "pre_reserva_expira_em");

-- AddForeignKey
ALTER TABLE "bloqueios_agenda" ADD CONSTRAINT "bloqueios_agenda_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creditos_organizador" ADD CONSTRAINT "creditos_organizador_organizador_id_fkey" FOREIGN KEY ("organizador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creditos_organizador" ADD CONSTRAINT "creditos_organizador_contratacao_origem_id_fkey" FOREIGN KEY ("contratacao_origem_id") REFERENCES "contratacoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creditos_organizador" ADD CONSTRAINT "creditos_organizador_contratacao_uso_id_fkey" FOREIGN KEY ("contratacao_uso_id") REFERENCES "contratacoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
