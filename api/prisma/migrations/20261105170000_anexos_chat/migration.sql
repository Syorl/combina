-- CreateEnum
CREATE TYPE "TipoAnexoMensagem" AS ENUM ('IMAGEM', 'PDF');

-- AlterTable
ALTER TABLE "mensagens" ALTER COLUMN "texto" DROP NOT NULL;

-- CreateTable
CREATE TABLE "anexos_mensagem" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "mensagem_id" UUID NOT NULL,
    "tipo" "TipoAnexoMensagem" NOT NULL,
    "nome_original" VARCHAR(255) NOT NULL,
    "arquivo" VARCHAR(100) NOT NULL,
    "miniatura" VARCHAR(100),
    "mime_type" VARCHAR(100) NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "largura" INTEGER,
    "altura" INTEGER,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anexos_mensagem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "anexos_mensagem_arquivo_key" ON "anexos_mensagem"("arquivo");

-- CreateIndex
CREATE UNIQUE INDEX "anexos_mensagem_miniatura_key" ON "anexos_mensagem"("miniatura");

-- CreateIndex
CREATE INDEX "anexos_mensagem_mensagem_id_idx" ON "anexos_mensagem"("mensagem_id");

-- AddForeignKey
ALTER TABLE "anexos_mensagem" ADD CONSTRAINT "anexos_mensagem_mensagem_id_fkey" FOREIGN KEY ("mensagem_id") REFERENCES "mensagens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
