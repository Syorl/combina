-- CreateTable conversas_leitura
CREATE TABLE IF NOT EXISTS "conversas_leitura" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "solicitacao_id" UUID NOT NULL,
    "lida_ate" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "arquivada" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "conversas_leitura_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "conversas_leitura_usuario_id_idx" ON "conversas_leitura"("usuario_id");
CREATE INDEX IF NOT EXISTS "conversas_leitura_solicitacao_id_idx" ON "conversas_leitura"("solicitacao_id");
CREATE UNIQUE INDEX IF NOT EXISTS "conversas_leitura_usuario_id_solicitacao_id_key" ON "conversas_leitura"("usuario_id", "solicitacao_id");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'conversas_leitura_usuario_id_fkey'
    ) THEN
        ALTER TABLE "conversas_leitura"
            ADD CONSTRAINT "conversas_leitura_usuario_id_fkey"
            FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'conversas_leitura_solicitacao_id_fkey'
    ) THEN
        ALTER TABLE "conversas_leitura"
            ADD CONSTRAINT "conversas_leitura_solicitacao_id_fkey"
            FOREIGN KEY ("solicitacao_id") REFERENCES "solicitacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
