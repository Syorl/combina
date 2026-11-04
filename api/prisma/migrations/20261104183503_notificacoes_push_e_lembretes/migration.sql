-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'LEMBRETE_EVENTO';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'LEMBRETE_AVALIACAO';

-- AlterTable
ALTER TABLE "preferencias_notificacao" ADD COLUMN IF NOT EXISTS "push" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable inscricoes_push
CREATE TABLE IF NOT EXISTS "inscricoes_push" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "user_agent" VARCHAR(120),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inscricoes_push_pkey" PRIMARY KEY ("id")
);

-- CreateTable lembretes_enviados
CREATE TABLE IF NOT EXISTS "lembretes_enviados" (
    "id" UUID NOT NULL,
    "chave" VARCHAR(120) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lembretes_enviados_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "inscricoes_push_endpoint_key" ON "inscricoes_push"("endpoint");
CREATE INDEX IF NOT EXISTS "inscricoes_push_usuario_id_idx" ON "inscricoes_push"("usuario_id");
CREATE UNIQUE INDEX IF NOT EXISTS "lembretes_enviados_chave_key" ON "lembretes_enviados"("chave");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'inscricoes_push_usuario_id_fkey'
    ) THEN
        ALTER TABLE "inscricoes_push"
            ADD CONSTRAINT "inscricoes_push_usuario_id_fkey"
            FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
