-- AlterTable
ALTER TABLE "usuarios"
    ADD COLUMN IF NOT EXISTS "telefone" VARCHAR(20),
    ADD COLUMN IF NOT EXISTS "bio" VARCHAR(280),
    ADD COLUMN IF NOT EXISTS "foto_url" VARCHAR(255);

-- CreateTable preferencias_notificacao
CREATE TABLE IF NOT EXISTS "preferencias_notificacao" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "tipo" "TipoNotificacao" NOT NULL,
    "plataforma" BOOLEAN NOT NULL DEFAULT true,
    "email" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preferencias_notificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable conversas_silenciadas
CREATE TABLE IF NOT EXISTS "conversas_silenciadas" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "solicitacao_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversas_silenciadas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "preferencias_notificacao_usuario_id_idx" ON "preferencias_notificacao"("usuario_id");
CREATE UNIQUE INDEX IF NOT EXISTS "preferencias_notificacao_usuario_id_tipo_key" ON "preferencias_notificacao"("usuario_id", "tipo");

CREATE INDEX IF NOT EXISTS "conversas_silenciadas_usuario_id_idx" ON "conversas_silenciadas"("usuario_id");
CREATE INDEX IF NOT EXISTS "conversas_silenciadas_solicitacao_id_idx" ON "conversas_silenciadas"("solicitacao_id");
CREATE UNIQUE INDEX IF NOT EXISTS "conversas_silenciadas_usuario_id_solicitacao_id_key" ON "conversas_silenciadas"("usuario_id", "solicitacao_id");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'preferencias_notificacao_usuario_id_fkey'
    ) THEN
        ALTER TABLE "preferencias_notificacao"
            ADD CONSTRAINT "preferencias_notificacao_usuario_id_fkey"
            FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'conversas_silenciadas_usuario_id_fkey'
    ) THEN
        ALTER TABLE "conversas_silenciadas"
            ADD CONSTRAINT "conversas_silenciadas_usuario_id_fkey"
            FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'conversas_silenciadas_solicitacao_id_fkey'
    ) THEN
        ALTER TABLE "conversas_silenciadas"
            ADD CONSTRAINT "conversas_silenciadas_solicitacao_id_fkey"
            FOREIGN KEY ("solicitacao_id") REFERENCES "solicitacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
