-- CreateEnum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OrigemBloqueioAgenda') THEN
        CREATE TYPE "OrigemBloqueioAgenda" AS ENUM ('MANUAL', 'CONTRATACAO');
    END IF;
END $$;

-- AlterTable bloqueios_agenda
ALTER TABLE "bloqueios_agenda"
    ADD COLUMN IF NOT EXISTS "origem" "OrigemBloqueioAgenda" NOT NULL DEFAULT 'MANUAL',
    ADD COLUMN IF NOT EXISTS "contratacao_id" UUID;

CREATE INDEX IF NOT EXISTS "bloqueios_agenda_contratacao_id_idx" ON "bloqueios_agenda"("contratacao_id");

-- CreateTable pacotes
CREATE TABLE IF NOT EXISTS "pacotes" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "descricao" TEXT NOT NULL,
    "preco_a_partir_de" DECIMAL(12,2) NOT NULL,
    "convidados_min" INTEGER,
    "convidados_max" INTEGER,
    "itens_inclusos" TEXT[] NOT NULL DEFAULT '{}'::text[],
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pacotes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "pacotes_perfil_fornecedor_id_ativo_ordem_idx" ON "pacotes"("perfil_fornecedor_id", "ativo", "ordem");

-- AlterTable solicitacoes
ALTER TABLE "solicitacoes"
    ADD COLUMN IF NOT EXISTS "pacote_id" UUID;

CREATE INDEX IF NOT EXISTS "solicitacoes_pacote_id_idx" ON "solicitacoes"("pacote_id");

-- AddForeignKeys
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'bloqueios_agenda_contratacao_id_fkey'
    ) THEN
        ALTER TABLE "bloqueios_agenda"
            ADD CONSTRAINT "bloqueios_agenda_contratacao_id_fkey"
            FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'pacotes_perfil_fornecedor_id_fkey'
    ) THEN
        ALTER TABLE "pacotes"
            ADD CONSTRAINT "pacotes_perfil_fornecedor_id_fkey"
            FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_pacote_id_fkey'
    ) THEN
        ALTER TABLE "solicitacoes"
            ADD CONSTRAINT "solicitacoes_pacote_id_fkey"
            FOREIGN KEY ("pacote_id") REFERENCES "pacotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
