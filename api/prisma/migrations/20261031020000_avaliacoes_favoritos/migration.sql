-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'AVALIACOES_REVELADAS';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'AVALIACAO_RECEBIDA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'AVALIACAO_RESPONDIDA';

-- AlterTable
ALTER TABLE "avaliacoes" ADD COLUMN IF NOT EXISTS "comunicacao" INTEGER,
ADD COLUMN IF NOT EXISTS "cumpriu_proposta" INTEGER,
ADD COLUMN IF NOT EXISTS "custo_beneficio" INTEGER,
ADD COLUMN IF NOT EXISTS "oculta_ate" TIMESTAMPTZ(3),
ADD COLUMN IF NOT EXISTS "pontualidade" INTEGER,
ADD COLUMN IF NOT EXISTS "qualidade" INTEGER,
ADD COLUMN IF NOT EXISTS "respondida_em" TIMESTAMPTZ(3),
ADD COLUMN IF NOT EXISTS "resposta" VARCHAR(1000),
ADD COLUMN IF NOT EXISTS "revelada" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "revelada_em" TIMESTAMPTZ(3),
ALTER COLUMN "nota" SET DATA TYPE DECIMAL(3,1);

-- CreateTable
CREATE TABLE IF NOT EXISTS "favoritos" (
    "id" UUID NOT NULL,
    "organizador_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "evento_id" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favoritos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "favoritos_organizador_id_evento_id_idx" ON "favoritos"("organizador_id", "evento_id");
CREATE INDEX IF NOT EXISTS "favoritos_perfil_fornecedor_id_idx" ON "favoritos"("perfil_fornecedor_id");
CREATE UNIQUE INDEX IF NOT EXISTS "favoritos_org_forn_evento_null_idx" ON "favoritos"("organizador_id", "perfil_fornecedor_id") WHERE "evento_id" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "favoritos_org_forn_evento_idx" ON "favoritos"("organizador_id", "perfil_fornecedor_id", "evento_id") WHERE "evento_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "avaliacoes_contratacao_id_idx" ON "avaliacoes"("contratacao_id");
CREATE INDEX IF NOT EXISTS "avaliacoes_revelada_oculta_ate_idx" ON "avaliacoes"("revelada", "oculta_ate");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'favoritos_organizador_id_fkey'
    ) THEN
        ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_organizador_id_fkey" FOREIGN KEY ("organizador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'favoritos_perfil_fornecedor_id_fkey'
    ) THEN
        ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'favoritos_evento_id_fkey'
    ) THEN
        ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
