-- CreateEnum
CREATE TYPE "AlvoDenuncia" AS ENUM ('PERFIL_FORNECEDOR', 'AVALIACAO', 'MENSAGEM');

-- CreateEnum
CREATE TYPE "MotivoDenuncia" AS ENUM ('SPAM', 'CONTEUDO_OFENSIVO', 'FRAUDE', 'INFORMACAO_FALSA', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusDenuncia" AS ENUM ('ABERTA', 'PROCEDENTE', 'ARQUIVADA');

-- AlterTable
ALTER TABLE "avaliacoes" ADD COLUMN     "ocultada_em" TIMESTAMPTZ(3);

-- AlterTable
-- A tabela "mensagens" só nasce na migration do chat (20261030120000), que vem depois desta na ordem.
-- Num banco novo ela ainda não existe aqui; a coluna é criada em 20261030190000_mensagens_ocultada_em.
ALTER TABLE IF EXISTS "mensagens" ADD COLUMN IF NOT EXISTS "ocultada_em" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "denuncias" (
    "id" UUID NOT NULL,
    "denunciante_id" UUID NOT NULL,
    "alvo" "AlvoDenuncia" NOT NULL,
    "alvo_id" UUID NOT NULL,
    "motivo" "MotivoDenuncia" NOT NULL,
    "descricao" VARCHAR(1000),
    "status" "StatusDenuncia" NOT NULL DEFAULT 'ABERTA',
    "decisao" TEXT,
    "decidida_por_id" UUID,
    "decidida_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "denuncias_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "denuncias_status_criado_em_idx" ON "denuncias"("status", "criado_em");

-- CreateIndex
CREATE INDEX "denuncias_alvo_alvo_id_idx" ON "denuncias"("alvo", "alvo_id");

-- AddForeignKey
ALTER TABLE "denuncias" ADD CONSTRAINT "denuncias_denunciante_id_fkey" FOREIGN KEY ("denunciante_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "denuncias" ADD CONSTRAINT "denuncias_decidida_por_id_fkey" FOREIGN KEY ("decidida_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
