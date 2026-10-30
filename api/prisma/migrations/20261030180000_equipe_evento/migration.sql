-- CreateEnum
CREATE TYPE "StatusMembro" AS ENUM ('CONVIDADO', 'ATIVO', 'RECUSADO', 'REMOVIDO');

-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE 'CONVITE_EQUIPE';

-- AlterTable
ALTER TABLE "tarefas" ADD COLUMN     "responsavel_id" UUID;

-- CreateTable
CREATE TABLE "membros_evento" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "status" "StatusMembro" NOT NULL DEFAULT 'CONVIDADO',
    "convidado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondido_em" TIMESTAMPTZ(3),

    CONSTRAINT "membros_evento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "membros_evento_usuario_id_status_idx" ON "membros_evento"("usuario_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "membros_evento_evento_id_usuario_id_key" ON "membros_evento"("evento_id", "usuario_id");

-- AddForeignKey
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_responsavel_id_fkey" FOREIGN KEY ("responsavel_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membros_evento" ADD CONSTRAINT "membros_evento_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membros_evento" ADD CONSTRAINT "membros_evento_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

