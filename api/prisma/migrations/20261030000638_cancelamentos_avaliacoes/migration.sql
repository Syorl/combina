-- CreateEnum
CREATE TYPE "PapelCancelamento" AS ENUM ('ORGANIZADOR', 'FORNECEDOR');

-- CreateEnum
CREATE TYPE "PapelAvaliacao" AS ENUM ('ORGANIZADOR', 'FORNECEDOR');

-- AlterTable
ALTER TABLE "contratacoes" ADD COLUMN     "cancelada_em" TIMESTAMPTZ(3),
ADD COLUMN     "cancelado_por" "PapelCancelamento",
ADD COLUMN     "motivo_cancelamento" VARCHAR(500);

-- CreateTable
CREATE TABLE "avaliacoes" (
    "id" UUID NOT NULL,
    "contratacao_id" UUID NOT NULL,
    "autor" "PapelAvaliacao" NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" VARCHAR(1000),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avaliacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_contratacao_id_autor_key" ON "avaliacoes"("contratacao_id", "autor");

-- AddForeignKey
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddCheckConstraint
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_nota_check" CHECK ("nota" >= 1 AND "nota" <= 5);
