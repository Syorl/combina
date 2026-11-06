-- AlterTable
ALTER TABLE "anexos_mensagem" ALTER COLUMN "id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "respostas_rapidas" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "titulo" VARCHAR(40) NOT NULL,
    "texto" VARCHAR(1000) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "respostas_rapidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modelos_proposta" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "itens_inclusos" TEXT NOT NULL,
    "valor_base" DECIMAL(12,2) NOT NULL,
    "percentual_sinal" INTEGER NOT NULL,
    "validade_dias" INTEGER NOT NULL DEFAULT 7,
    "observacoes" VARCHAR(1000),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "modelos_proposta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "respostas_rapidas_perfil_fornecedor_id_idx" ON "respostas_rapidas"("perfil_fornecedor_id");

-- CreateIndex
CREATE INDEX "modelos_proposta_perfil_fornecedor_id_idx" ON "modelos_proposta"("perfil_fornecedor_id");

-- AddForeignKey
ALTER TABLE "respostas_rapidas" ADD CONSTRAINT "respostas_rapidas_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modelos_proposta" ADD CONSTRAINT "modelos_proposta_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
