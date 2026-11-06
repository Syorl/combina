-- CreateEnum
CREATE TYPE "StatusCombo" AS ENUM ('AGUARDANDO', 'ATIVO', 'PAUSADO', 'ENCERRADO');

-- CreateEnum
CREATE TYPE "StatusParticipanteCombo" AS ENUM ('CONVIDADO', 'ACEITO', 'RECUSADO', 'SAIU');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoNotificacao" ADD VALUE 'COMBO_CONVITE';
ALTER TYPE "TipoNotificacao" ADD VALUE 'COMBO_ATUALIZADO';

-- AlterTable
ALTER TABLE "propostas" ADD COLUMN     "desconto_combo_percentual" INTEGER;

-- AlterTable
ALTER TABLE "solicitacoes" ADD COLUMN     "combo_id" UUID,
ADD COLUMN     "moodboard_anexado" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "itens_moodboard" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "foto_portfolio_id" UUID NOT NULL,
    "nota" VARCHAR(140),
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "itens_moodboard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "combos" (
    "id" UUID NOT NULL,
    "criador_id" UUID NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "descricao" VARCHAR(600) NOT NULL,
    "desconto_percentual" INTEGER NOT NULL,
    "capa_foto_id" UUID,
    "status" "StatusCombo" NOT NULL DEFAULT 'AGUARDANDO',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "combos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participantes_combo" (
    "id" UUID NOT NULL,
    "combo_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "servico_id" UUID,
    "pacote_id" UUID,
    "status" "StatusParticipanteCombo" NOT NULL DEFAULT 'CONVIDADO',
    "respondido_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "participantes_combo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "itens_moodboard_evento_id_ordem_idx" ON "itens_moodboard"("evento_id", "ordem");

-- CreateIndex
CREATE INDEX "itens_moodboard_foto_portfolio_id_idx" ON "itens_moodboard"("foto_portfolio_id");

-- CreateIndex
CREATE UNIQUE INDEX "itens_moodboard_evento_id_foto_portfolio_id_key" ON "itens_moodboard"("evento_id", "foto_portfolio_id");

-- CreateIndex
CREATE INDEX "combos_status_idx" ON "combos"("status");

-- CreateIndex
CREATE INDEX "combos_criador_id_idx" ON "combos"("criador_id");

-- CreateIndex
CREATE INDEX "participantes_combo_perfil_fornecedor_id_status_idx" ON "participantes_combo"("perfil_fornecedor_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "participantes_combo_combo_id_perfil_fornecedor_id_key" ON "participantes_combo"("combo_id", "perfil_fornecedor_id");

-- CreateIndex
CREATE INDEX "solicitacoes_combo_id_idx" ON "solicitacoes"("combo_id");

-- AddForeignKey
ALTER TABLE "solicitacoes" ADD CONSTRAINT "solicitacoes_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "combos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_moodboard" ADD CONSTRAINT "itens_moodboard_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_moodboard" ADD CONSTRAINT "itens_moodboard_foto_portfolio_id_fkey" FOREIGN KEY ("foto_portfolio_id") REFERENCES "fotos_portfolio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combos" ADD CONSTRAINT "combos_criador_id_fkey" FOREIGN KEY ("criador_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "combos" ADD CONSTRAINT "combos_capa_foto_id_fkey" FOREIGN KEY ("capa_foto_id") REFERENCES "fotos_portfolio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_combo" ADD CONSTRAINT "participantes_combo_combo_id_fkey" FOREIGN KEY ("combo_id") REFERENCES "combos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_combo" ADD CONSTRAINT "participantes_combo_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_combo" ADD CONSTRAINT "participantes_combo_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_combo" ADD CONSTRAINT "participantes_combo_pacote_id_fkey" FOREIGN KEY ("pacote_id") REFERENCES "pacotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Regras que o banco garante (além da validação na API).
ALTER TABLE "combos" ADD CONSTRAINT "combos_desconto_faixa" CHECK ("desconto_percentual" BETWEEN 5 AND 20);
ALTER TABLE "participantes_combo" ADD CONSTRAINT "participantes_combo_um_item" CHECK (NOT ("servico_id" IS NOT NULL AND "pacote_id" IS NOT NULL));
