-- CreateEnum
CREATE TYPE "StatusTarefa" AS ENUM ('PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA');

-- CreateTable
CREATE TABLE "orcamentos" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "teto" DECIMAL(12,2) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orcamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orcamento_categorias" (
    "id" UUID NOT NULL,
    "orcamento_id" UUID NOT NULL,
    "categoria" "CategoriaServico" NOT NULL,
    "teto" DECIMAL(12,2) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orcamento_categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gastos_manuais" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "descricao" VARCHAR(200) NOT NULL,
    "categoria" "CategoriaServico" NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "data" DATE NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "gastos_manuais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarefas" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "descricao" TEXT,
    "prazo" TIMESTAMPTZ(3),
    "responsavel" VARCHAR(120),
    "status" "StatusTarefa" NOT NULL DEFAULT 'PENDENTE',
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tarefas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_cronograma" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "inicio" TIMESTAMPTZ(3) NOT NULL,
    "fim" TIMESTAMPTZ(3),
    "atividade" VARCHAR(200) NOT NULL,
    "local" VARCHAR(200),
    "observacao" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "itens_cronograma_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "orcamentos_evento_id_key" ON "orcamentos"("evento_id");

-- CreateIndex
CREATE UNIQUE INDEX "orcamento_categorias_orcamento_id_categoria_key" ON "orcamento_categorias"("orcamento_id", "categoria");

-- CreateIndex
CREATE INDEX "gastos_manuais_evento_id_idx" ON "gastos_manuais"("evento_id");

-- CreateIndex
CREATE INDEX "tarefas_evento_id_status_idx" ON "tarefas"("evento_id", "status");

-- CreateIndex
CREATE INDEX "itens_cronograma_evento_id_inicio_idx" ON "itens_cronograma"("evento_id", "inicio");

-- AddForeignKey
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orcamento_categorias" ADD CONSTRAINT "orcamento_categorias_orcamento_id_fkey" FOREIGN KEY ("orcamento_id") REFERENCES "orcamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos_manuais" ADD CONSTRAINT "gastos_manuais_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_cronograma" ADD CONSTRAINT "itens_cronograma_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
