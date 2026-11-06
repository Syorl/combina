-- AlterTable
ALTER TABLE "pedidos_agora" ADD COLUMN     "cupom_id" UUID,
ADD COLUMN     "desconto" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "desconto_fidelidade" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AddForeignKey
ALTER TABLE "pedidos_agora" ADD CONSTRAINT "pedidos_agora_cupom_id_fkey" FOREIGN KEY ("cupom_id") REFERENCES "cupons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
