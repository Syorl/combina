-- AlterTable usuarios
ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "codigo_indicacao" VARCHAR(20);
CREATE UNIQUE INDEX IF NOT EXISTS "usuarios_codigo_indicacao_key" ON "usuarios"("codigo_indicacao");

-- CreateTable visitas_loja
CREATE TABLE IF NOT EXISTS "visitas_loja" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "dia" DATE NOT NULL,
    "total" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "visitas_loja_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "visitas_loja_perfil_fornecedor_id_dia_key" ON "visitas_loja"("perfil_fornecedor_id", "dia");
CREATE INDEX IF NOT EXISTS "visitas_loja_perfil_fornecedor_id_dia_idx" ON "visitas_loja"("perfil_fornecedor_id", "dia");

-- CreateTable indicacoes
CREATE TABLE IF NOT EXISTS "indicacoes" (
    "id" UUID NOT NULL,
    "indicador_id" UUID NOT NULL,
    "indicado_id" UUID NOT NULL,
    "codigo_usado" VARCHAR(20) NOT NULL,
    "credito_concedido" BOOLEAN NOT NULL DEFAULT false,
    "credito_concedido_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "indicacoes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "indicacoes_indicado_id_key" ON "indicacoes"("indicado_id");
CREATE INDEX IF NOT EXISTS "indicacoes_indicador_id_idx" ON "indicacoes"("indicador_id");

-- AddForeignKeys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'visitas_loja_perfil_fornecedor_id_fkey'
    ) THEN
        ALTER TABLE "visitas_loja"
            ADD CONSTRAINT "visitas_loja_perfil_fornecedor_id_fkey"
            FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'indicacoes_indicador_id_fkey'
    ) THEN
        ALTER TABLE "indicacoes"
            ADD CONSTRAINT "indicacoes_indicador_id_fkey"
            FOREIGN KEY ("indicador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'indicacoes_indicado_id_fkey'
    ) THEN
        ALTER TABLE "indicacoes"
            ADD CONSTRAINT "indicacoes_indicado_id_fkey"
            FOREIGN KEY ("indicado_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
