-- CreateEnum
CREATE TYPE "EtapaDiaD" AS ENUM ('A_CAMINHO', 'CHEGOU', 'MONTANDO', 'PRONTO', 'FINALIZADO');

-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE 'DIA_D_CHECKIN_FORNECEDOR';

-- AlterTable
ALTER TABLE "contratacoes" ADD COLUMN     "etapa_dia_d" "EtapaDiaD";

-- CreateTable
CREATE TABLE "status_dia_d_fornecedor" (
    "id" UUID NOT NULL,
    "contratacao_id" UUID NOT NULL,
    "etapa" "EtapaDiaD" NOT NULL,
    "autor_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_dia_d_fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "status_dia_d_fornecedor_contratacao_id_criado_em_idx" ON "status_dia_d_fornecedor"("contratacao_id", "criado_em");

-- CreateIndex
CREATE INDEX "status_dia_d_fornecedor_autor_id_idx" ON "status_dia_d_fornecedor"("autor_id");

-- AddForeignKey
ALTER TABLE "status_dia_d_fornecedor" ADD CONSTRAINT "status_dia_d_fornecedor_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_dia_d_fornecedor" ADD CONSTRAINT "status_dia_d_fornecedor_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
