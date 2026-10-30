-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AcaoAuditoria" ADD VALUE 'PORTFOLIO_FOTO_ENVIADA';
ALTER TYPE "AcaoAuditoria" ADD VALUE 'PORTFOLIO_FOTO_REMOVIDA';

-- CreateTable
CREATE TABLE "fotos_portfolio" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "arquivo" VARCHAR(60) NOT NULL,
    "miniatura" VARCHAR(60) NOT NULL,
    "largura" INTEGER NOT NULL,
    "altura" INTEGER NOT NULL,
    "descricao_alt" VARCHAR(200),
    "tipo_evento" VARCHAR(40),
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fotos_portfolio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fotos_portfolio_perfil_fornecedor_id_ordem_idx" ON "fotos_portfolio"("perfil_fornecedor_id", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "fotos_portfolio_arquivo_key" ON "fotos_portfolio"("arquivo");

-- CreateIndex
CREATE UNIQUE INDEX "fotos_portfolio_miniatura_key" ON "fotos_portfolio"("miniatura");

-- AddForeignKey
ALTER TABLE "fotos_portfolio" ADD CONSTRAINT "fotos_portfolio_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

