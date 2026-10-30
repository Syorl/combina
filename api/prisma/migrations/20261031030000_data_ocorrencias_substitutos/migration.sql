-- Sequence para protocolo de ocorrencias
CREATE SEQUENCE IF NOT EXISTS protocolo_ocorrencia_seq START 1;

-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'MUDANCA_DATA_SOLICITADA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'MUDANCA_DATA_RESPONDIDA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'MUDANCA_DATA_CONFIRMADA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'OCORRENCIA_ABERTA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'OCORRENCIA_RESPONDIDA';
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'OCORRENCIA_DECIDIDA';

ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'EVENTO_DATA_ALTERADA';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_OCORRENCIA_DECIDIDA';

-- CreateEnum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StatusMudancaData') THEN
        CREATE TYPE "StatusMudancaData" AS ENUM ('PENDENTE', 'CONFIRMADA', 'CANCELADA', 'EXPIRADA');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SituacaoRespostaMudancaData') THEN
        CREATE TYPE "SituacaoRespostaMudancaData" AS ENUM ('PENDENTE', 'DISPONIVEL', 'DISPONIVEL_COM_CUSTO', 'INDISPONIVEL');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TipoOcorrencia') THEN
        CREATE TYPE "TipoOcorrencia" AS ENUM ('ATRASO', 'NAO_COMPARECEU', 'SERVICO_INCOMPLETO', 'QUALIDADE_DIVERGENTE', 'COBRANCA_INDEVIDA', 'OUTRO');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StatusOcorrencia') THEN
        CREATE TYPE "StatusOcorrencia" AS ENUM ('ABERTA', 'EM_ANALISE', 'RESOLVIDA');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DecisaoOcorrencia') THEN
        CREATE TYPE "DecisaoOcorrencia" AS ENUM ('LIBERAR_FORNECEDOR', 'REEMBOLSO_INTEGRAL', 'ACORDO_PARCIAL');
    END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "solicitacoes_mudanca_data" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "data_atual" TIMESTAMPTZ(3) NOT NULL,
    "nova_data_proposta" TIMESTAMPTZ(3) NOT NULL,
    "status" "StatusMudancaData" NOT NULL DEFAULT 'PENDENTE',
    "prazo_resposta_em" TIMESTAMPTZ(3) NOT NULL,
    "aceita_custo_extra" BOOLEAN NOT NULL DEFAULT false,
    "total_custo_extra" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "confirmada_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitacoes_mudanca_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "respostas_mudanca_data_fornecedor" (
    "id" UUID NOT NULL,
    "solicitacao_mudanca_id" UUID NOT NULL,
    "contratacao_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "situacao" "SituacaoRespostaMudancaData" NOT NULL DEFAULT 'PENDENTE',
    "custo_adicional" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "observacao" TEXT,
    "respondido_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "respostas_mudanca_data_fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ocorrencias" (
    "id" UUID NOT NULL,
    "protocolo" VARCHAR(20) NOT NULL,
    "contratacao_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "papel_autor" "PapelAvaliacao" NOT NULL,
    "tipo" "TipoOcorrencia" NOT NULL,
    "descricao" TEXT NOT NULL,
    "evidencias_texto" TEXT,
    "status" "StatusOcorrencia" NOT NULL DEFAULT 'ABERTA',
    "resposta" TEXT,
    "resposta_em" TIMESTAMPTZ(3),
    "decisao" "DecisaoOcorrencia",
    "decisao_justificativa" TEXT,
    "percentual_reembolso" INTEGER,
    "valor_reembolso" DECIMAL(12,2),
    "valor_liberado" DECIMAL(12,2),
    "decidido_por_id" UUID,
    "decidido_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ocorrencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "historico_ocorrencias" (
    "id" UUID NOT NULL,
    "ocorrencia_id" UUID NOT NULL,
    "ator_id" UUID,
    "titulo" VARCHAR(120) NOT NULL,
    "descricao" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_ocorrencias_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ocorrencias_protocolo_key" ON "ocorrencias"("protocolo");
CREATE INDEX IF NOT EXISTS "solicitacoes_mudanca_data_evento_id_status_idx" ON "solicitacoes_mudanca_data"("evento_id", "status");
CREATE INDEX IF NOT EXISTS "respostas_mudanca_data_fornecedor_solicitacao_mudanca_id_idx" ON "respostas_mudanca_data_fornecedor"("solicitacao_mudanca_id");
CREATE INDEX IF NOT EXISTS "respostas_mudanca_data_fornecedor_contratacao_id_idx" ON "respostas_mudanca_data_fornecedor"("contratacao_id");
CREATE INDEX IF NOT EXISTS "respostas_mudanca_data_fornecedor_perfil_fornecedor_id_idx" ON "respostas_mudanca_data_fornecedor"("perfil_fornecedor_id");
CREATE INDEX IF NOT EXISTS "ocorrencias_contratacao_id_status_idx" ON "ocorrencias"("contratacao_id", "status");
CREATE INDEX IF NOT EXISTS "ocorrencias_status_idx" ON "ocorrencias"("status");
CREATE INDEX IF NOT EXISTS "historico_ocorrencias_ocorrencia_id_idx" ON "historico_ocorrencias"("ocorrencia_id");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_mudanca_data_evento_id_fkey') THEN
        ALTER TABLE "solicitacoes_mudanca_data" ADD CONSTRAINT "solicitacoes_mudanca_data_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'respostas_mudanca_data_fornecedor_solicitacao_mudanca_id_fkey') THEN
        ALTER TABLE "respostas_mudanca_data_fornecedor" ADD CONSTRAINT "respostas_mudanca_data_fornecedor_solicitacao_mudanca_id_fkey" FOREIGN KEY ("solicitacao_mudanca_id") REFERENCES "solicitacoes_mudanca_data"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'respostas_mudanca_data_fornecedor_contratacao_id_fkey') THEN
        ALTER TABLE "respostas_mudanca_data_fornecedor" ADD CONSTRAINT "respostas_mudanca_data_fornecedor_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'respostas_mudanca_data_fornecedor_perfil_fornecedor_id_fkey') THEN
        ALTER TABLE "respostas_mudanca_data_fornecedor" ADD CONSTRAINT "respostas_mudanca_data_fornecedor_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ocorrencias_contratacao_id_fkey') THEN
        ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ocorrencias_autor_id_fkey') THEN
        ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ocorrencias_decidido_por_id_fkey') THEN
        ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_decidido_por_id_fkey" FOREIGN KEY ("decidido_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historico_ocorrencias_ocorrencia_id_fkey') THEN
        ALTER TABLE "historico_ocorrencias" ADD CONSTRAINT "historico_ocorrencias_ocorrencia_id_fkey" FOREIGN KEY ("ocorrencia_id") REFERENCES "ocorrencias"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
