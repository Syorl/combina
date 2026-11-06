-- AlterTable
ALTER TABLE "notificacoes" ADD COLUMN     "adiado_email" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "adiado_push" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "agrupadas" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "evento_id" UUID;

-- CreateTable
CREATE TABLE "preferencias_nao_perturbe" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "inicio" VARCHAR(5) NOT NULL DEFAULT '22:00',
    "fim" VARCHAR(5) NOT NULL DEFAULT '08:00',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "preferencias_nao_perturbe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "preferencias_nao_perturbe_usuario_id_key" ON "preferencias_nao_perturbe"("usuario_id");

-- CreateIndex
CREATE INDEX "notificacoes_usuario_id_tipo_evento_id_criado_em_idx" ON "notificacoes"("usuario_id", "tipo", "evento_id", "criado_em");

-- AddForeignKey
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preferencias_nao_perturbe" ADD CONSTRAINT "preferencias_nao_perturbe_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

