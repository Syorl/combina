-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'COMUNICADO';

-- AlterEnum
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_CONFIGURACAO_ALTERADA';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_COMUNICADO_CRIADO';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_COMUNICADO_CANCELADO';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_CATALOGO_ALTERADO';
ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_SESSOES_ENCERRADAS';

-- CreateEnum
CREATE TYPE "PublicoComunicado" AS ENUM ('TODOS', 'FORNECEDORES', 'ORGANIZADORES');

-- CreateEnum
CREATE TYPE "TipoPedidoLgpd" AS ENUM ('EXPORTACAO', 'EXCLUSAO');

-- CreateEnum
CREATE TYPE "StatusPedidoLgpd" AS ENUM ('PENDENTE', 'CONCLUIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "StatusExecucaoRotina" AS ENUM ('SUCESSO', 'FALHA');

-- CreateTable
CREATE TABLE "configuracoes_plataforma" (
    "chave" VARCHAR(60) NOT NULL,
    "valor" JSONB NOT NULL,
    "descricao" VARCHAR(255),
    "atualizado_por" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "configuracoes_plataforma_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "comunicados" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "publico" "PublicoComunicado" NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "texto" TEXT NOT NULL,
    "link" VARCHAR(255),
    "agendado_para" TIMESTAMPTZ(3),
    "enviado_em" TIMESTAMPTZ(3),
    "cancelado_em" TIMESTAMPTZ(3),
    "criado_por_id" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comunicados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias_catalogo" (
    "categoria" "CategoriaServico" NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "icone" VARCHAR(80),
    "nome_exibicao" VARCHAR(100),
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categorias_catalogo_pkey" PRIMARY KEY ("categoria")
);

-- CreateTable
CREATE TABLE "destaques_home" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "perfil_fornecedor_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "valido_ate" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "destaques_home_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedidos_lgpd" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID NOT NULL,
    "tipo" "TipoPedidoLgpd" NOT NULL,
    "status" "StatusPedidoLgpd" NOT NULL DEFAULT 'PENDENTE',
    "prazo_atendimento" TIMESTAMPTZ(3) NOT NULL,
    "concluido_em" TIMESTAMPTZ(3),
    "detalhes" JSONB,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pedidos_lgpd_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "execucoes_rotina" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome_rotina" VARCHAR(100) NOT NULL,
    "iniciado_em" TIMESTAMPTZ(3) NOT NULL,
    "duracao_ms" INTEGER NOT NULL,
    "status" "StatusExecucaoRotina" NOT NULL,
    "erro" TEXT,
    "detalhes" JSONB,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "execucoes_rotina_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "comunicados_agendado_para_enviado_em_idx" ON "comunicados"("agendado_para", "enviado_em");

-- CreateIndex
CREATE INDEX "destaques_home_ativo_ordem_idx" ON "destaques_home"("ativo", "ordem");

-- CreateIndex
CREATE INDEX "pedidos_lgpd_status_prazo_atendimento_idx" ON "pedidos_lgpd"("status", "prazo_atendimento");

-- CreateIndex
CREATE INDEX "execucoes_rotina_nome_rotina_iniciado_em_idx" ON "execucoes_rotina"("nome_rotina", "iniciado_em");

-- AddForeignKey
ALTER TABLE "destaques_home" ADD CONSTRAINT "destaques_home_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_lgpd" ADD CONSTRAINT "pedidos_lgpd_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
