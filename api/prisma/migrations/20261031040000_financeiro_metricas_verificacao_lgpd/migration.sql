-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'VERIFICACAO_APROVADA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'VERIFICACAO_REJEITADA';

ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_VERIFICACAO_DECIDIDA';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'CONTA_EXCLUIDA';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'DADOS_EXPORTADOS';

-- CreateEnum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StatusVerificacao') THEN
        CREATE TYPE "StatusVerificacao" AS ENUM ('PENDENTE', 'APROVADO', 'REJEITADO');
    END IF;
END $$;

-- AlterTable Eventos
ALTER TABLE "eventos"
    ADD COLUMN IF NOT EXISTS "tipo_evento" VARCHAR(50),
    ADD COLUMN IF NOT EXISTS "sem_data" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "horario_inicio" VARCHAR(10),
    ADD COLUMN IF NOT EXISTS "horario_fim" VARCHAR(10),
    ADD COLUMN IF NOT EXISTS "bairro" VARCHAR(80),
    ADD COLUMN IF NOT EXISTS "orcamento_total" DECIMAL(12,2),
    ADD COLUMN IF NOT EXISTS "necessidades" JSONB,
    ADD COLUMN IF NOT EXISTS "etapa_atual" INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS "publicado" BOOLEAN NOT NULL DEFAULT true,
    ALTER COLUMN "data" DROP NOT NULL,
    ALTER COLUMN "municipio_id" DROP NOT NULL,
    ALTER COLUMN "cidade" DROP NOT NULL,
    ALTER COLUMN "uf" DROP NOT NULL;

-- AlterTable PerfisFornecedor
ALTER TABLE "perfis_fornecedor"
    ADD COLUMN IF NOT EXISTS "verificado" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable verificacoes_fornecedor
CREATE TABLE IF NOT EXISTS "verificacoes_fornecedor" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "cnpj" VARCHAR(20) NOT NULL,
    "razao_social" VARCHAR(150) NOT NULL,
    "telefone_verificado" VARCHAR(25) NOT NULL,
    "comprovante_endereco_descricao" TEXT NOT NULL,
    "status" "StatusVerificacao" NOT NULL DEFAULT 'PENDENTE',
    "motivo_rejeicao" TEXT,
    "analisado_por_id" UUID,
    "analisado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verificacoes_fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable visualizacoes_fornecedor_diarias
CREATE TABLE IF NOT EXISTS "visualizacoes_fornecedor_diarias" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "data" DATE NOT NULL,
    "quantidade" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "visualizacoes_fornecedor_diarias_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "verificacoes_fornecedor_perfil_fornecedor_id_key" ON "verificacoes_fornecedor"("perfil_fornecedor_id");
CREATE INDEX IF NOT EXISTS "verificacoes_fornecedor_status_idx" ON "verificacoes_fornecedor"("status");
CREATE UNIQUE INDEX IF NOT EXISTS "visualizacoes_fornecedor_diarias_perfil_fornecedor_id_data_key" ON "visualizacoes_fornecedor_diarias"("perfil_fornecedor_id", "data");
CREATE INDEX IF NOT EXISTS "visualizacoes_fornecedor_diarias_perfil_fornecedor_id_data_idx" ON "visualizacoes_fornecedor_diarias"("perfil_fornecedor_id", "data");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verificacoes_fornecedor_perfil_fornecedor_id_fkey') THEN
        ALTER TABLE "verificacoes_fornecedor" ADD CONSTRAINT "verificacoes_fornecedor_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verificacoes_fornecedor_analisado_por_id_fkey') THEN
        ALTER TABLE "verificacoes_fornecedor" ADD CONSTRAINT "verificacoes_fornecedor_analisado_por_id_fkey" FOREIGN KEY ("analisado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'visualizacoes_fornecedor_diarias_perfil_fornecedor_id_fkey') THEN
        ALTER TABLE "visualizacoes_fornecedor_diarias" ADD CONSTRAINT "visualizacoes_fornecedor_diarias_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
