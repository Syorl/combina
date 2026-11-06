-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE 'AVALIACAO_ITEM_CRITICA';

-- CreateTable
CREATE TABLE "avaliacoes_itens" (
    "id" UUID NOT NULL,
    "item_agora_id" UUID,
    "servico_id" UUID,
    "pacote_id" UUID,
    "pedido_agora_id" UUID,
    "contratacao_id" UUID,
    "autor_id" UUID NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" VARCHAR(280),
    "resposta" VARCHAR(500),
    "respondida_em" TIMESTAMPTZ(3),
    "ocultada_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "avaliacoes_itens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "avaliacoes_itens_item_agora_id_idx" ON "avaliacoes_itens"("item_agora_id");

-- CreateIndex
CREATE INDEX "avaliacoes_itens_servico_id_idx" ON "avaliacoes_itens"("servico_id");

-- CreateIndex
CREATE INDEX "avaliacoes_itens_pacote_id_idx" ON "avaliacoes_itens"("pacote_id");

-- CreateIndex
CREATE INDEX "avaliacoes_itens_pedido_agora_id_idx" ON "avaliacoes_itens"("pedido_agora_id");

-- CreateIndex
CREATE INDEX "avaliacoes_itens_contratacao_id_idx" ON "avaliacoes_itens"("contratacao_id");

-- CreateIndex
CREATE INDEX "avaliacoes_itens_autor_id_idx" ON "avaliacoes_itens"("autor_id");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_itens_pedido_agora_id_item_agora_id_key" ON "avaliacoes_itens"("pedido_agora_id", "item_agora_id");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_itens_contratacao_id_servico_id_key" ON "avaliacoes_itens"("contratacao_id", "servico_id");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_itens_contratacao_id_pacote_id_key" ON "avaliacoes_itens"("contratacao_id", "pacote_id");

-- AddForeignKey
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "avaliacoes_itens_item_agora_id_fkey" FOREIGN KEY ("item_agora_id") REFERENCES "itens_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "avaliacoes_itens_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "avaliacoes_itens_pacote_id_fkey" FOREIGN KEY ("pacote_id") REFERENCES "pacotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "avaliacoes_itens_pedido_agora_id_fkey" FOREIGN KEY ("pedido_agora_id") REFERENCES "pedidos_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "avaliacoes_itens_contratacao_id_fkey" FOREIGN KEY ("contratacao_id") REFERENCES "contratacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "avaliacoes_itens_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Constraints CHECK: exatamente um alvo, exatamente uma origem e nota de 1 a 5
ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "chk_avaliacoes_itens_alvo_exato"
    CHECK (
        (CASE WHEN "item_agora_id" IS NOT NULL THEN 1 ELSE 0 END +
         CASE WHEN "servico_id" IS NOT NULL THEN 1 ELSE 0 END +
         CASE WHEN "pacote_id" IS NOT NULL THEN 1 ELSE 0 END) = 1
    );

ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "chk_avaliacoes_itens_origem_exata"
    CHECK (
        (CASE WHEN "pedido_agora_id" IS NOT NULL THEN 1 ELSE 0 END +
         CASE WHEN "contratacao_id" IS NOT NULL THEN 1 ELSE 0 END) = 1
    );

ALTER TABLE "avaliacoes_itens" ADD CONSTRAINT "chk_avaliacoes_itens_nota"
    CHECK ("nota" >= 1 AND "nota" <= 5);
