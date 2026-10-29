-- CreateEnum
CREATE TYPE "StatusEvento" AS ENUM ('ATIVO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "StatusAprovacaoFornecedor" AS ENUM ('PENDENTE', 'APROVADO', 'REJEITADO', 'SUSPENSO');

-- CreateEnum
CREATE TYPE "CategoriaServico" AS ENUM ('BUFFET', 'BEBIDAS', 'DECORACAO', 'FOTOGRAFIA', 'VIDEO', 'MUSICA', 'ESPACO', 'CERIMONIAL', 'OUTROS');

-- CreateTable
CREATE TABLE "eventos" (
    "id" UUID NOT NULL,
    "organizador_id" UUID NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "descricao" TEXT,
    "data" TIMESTAMPTZ(3) NOT NULL,
    "cidade" VARCHAR(100) NOT NULL,
    "uf" CHAR(2) NOT NULL,
    "endereco" VARCHAR(255),
    "convidados_estimados" INTEGER,
    "status" "StatusEvento" NOT NULL DEFAULT 'ATIVO',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfis_fornecedor" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "nome_comercial" VARCHAR(120) NOT NULL,
    "descricao" TEXT NOT NULL,
    "cidade" VARCHAR(100) NOT NULL,
    "uf" CHAR(2) NOT NULL,
    "telefone" VARCHAR(20),
    "status_aprovacao" "StatusAprovacaoFornecedor" NOT NULL DEFAULT 'PENDENTE',
    "motivo_status" TEXT,
    "aprovado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "perfis_fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servicos" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "categoria" "CategoriaServico" NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "descricao" TEXT NOT NULL,
    "preco_base" DECIMAL(12,2),
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_organizador_id_idx" ON "eventos"("organizador_id");

-- CreateIndex
CREATE UNIQUE INDEX "perfis_fornecedor_usuario_id_key" ON "perfis_fornecedor"("usuario_id");

-- CreateIndex
CREATE INDEX "perfis_fornecedor_status_aprovacao_uf_cidade_idx" ON "perfis_fornecedor"("status_aprovacao", "uf", "cidade");

-- CreateIndex
CREATE INDEX "servicos_categoria_ativo_idx" ON "servicos"("categoria", "ativo");

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_organizador_id_fkey" FOREIGN KEY ("organizador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfis_fornecedor" ADD CONSTRAINT "perfis_fornecedor_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
