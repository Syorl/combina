-- CreateEnum
CREATE TYPE "TipoDescontoCupom" AS ENUM ('PERCENTUAL', 'VALOR_FIXO');

-- CreateEnum
CREATE TYPE "EscopoCupom" AS ENUM ('AGORA', 'PROPOSTAS', 'AMBOS');

-- AlterTable
ALTER TABLE "indicacoes" ADD COLUMN     "cupom_agora_em" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "cupons" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID,
    "dono_usuario_id" UUID,
    "codigo" VARCHAR(16) NOT NULL,
    "tipo" "TipoDescontoCupom" NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "minimo_pedido" DECIMAL(10,2),
    "valido_ate" TIMESTAMPTZ(3),
    "limite_total" INTEGER,
    "limite_por_cliente" INTEGER,
    "usos_totais" INTEGER NOT NULL DEFAULT 0,
    "escopo" "EscopoCupom" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "desativado_por_admin_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usos_cupom" (
    "id" UUID NOT NULL,
    "cupom_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "pedido_agora_id" UUID,
    "proposta_id" UUID,
    "valor_desconto" DECIMAL(10,2) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usos_cupom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fidelidade_agora" (
    "perfil_fornecedor_id" UUID NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "pedidos_necessarios" INTEGER NOT NULL,
    "tipo" "TipoDescontoCupom" NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "fidelidade_agora_pkey" PRIMARY KEY ("perfil_fornecedor_id")
);

-- CreateTable
CREATE TABLE "resgates_fidelidade" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "pedido_agora_id" UUID NOT NULL,
    "valor_desconto" DECIMAL(10,2) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resgates_fidelidade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cupons_codigo_key" ON "cupons"("codigo");

-- CreateIndex
CREATE INDEX "cupons_perfil_fornecedor_id_ativo_idx" ON "cupons"("perfil_fornecedor_id", "ativo");

-- CreateIndex
CREATE INDEX "cupons_dono_usuario_id_idx" ON "cupons"("dono_usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "usos_cupom_pedido_agora_id_key" ON "usos_cupom"("pedido_agora_id");

-- CreateIndex
CREATE UNIQUE INDEX "usos_cupom_proposta_id_key" ON "usos_cupom"("proposta_id");

-- CreateIndex
CREATE INDEX "usos_cupom_cupom_id_usuario_id_idx" ON "usos_cupom"("cupom_id", "usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "resgates_fidelidade_pedido_agora_id_key" ON "resgates_fidelidade"("pedido_agora_id");

-- CreateIndex
CREATE INDEX "resgates_fidelidade_perfil_fornecedor_id_cliente_id_idx" ON "resgates_fidelidade"("perfil_fornecedor_id", "cliente_id");

-- AddForeignKey
ALTER TABLE "cupons" ADD CONSTRAINT "cupons_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cupons" ADD CONSTRAINT "cupons_dono_usuario_id_fkey" FOREIGN KEY ("dono_usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usos_cupom" ADD CONSTRAINT "usos_cupom_cupom_id_fkey" FOREIGN KEY ("cupom_id") REFERENCES "cupons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usos_cupom" ADD CONSTRAINT "usos_cupom_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fidelidade_agora" ADD CONSTRAINT "fidelidade_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resgates_fidelidade" ADD CONSTRAINT "resgates_fidelidade_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resgates_fidelidade" ADD CONSTRAINT "resgates_fidelidade_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Regras que o banco garante mesmo se a aplicação falhar.
ALTER TABLE "cupons" ADD CONSTRAINT "cupons_valor_check" CHECK ("valor" > 0 AND ("tipo" <> 'PERCENTUAL' OR "valor" <= 90));
ALTER TABLE "cupons" ADD CONSTRAINT "cupons_usos_check" CHECK ("usos_totais" >= 0 AND ("limite_total" IS NULL OR "usos_totais" <= "limite_total"));
ALTER TABLE "fidelidade_agora" ADD CONSTRAINT "fidelidade_agora_check" CHECK ("pedidos_necessarios" BETWEEN 2 AND 50 AND "valor" > 0 AND ("tipo" <> 'PERCENTUAL' OR "valor" <= 90));

ALTER TYPE "AcaoAuditoria" ADD VALUE IF NOT EXISTS 'ADMIN_CUPOM_DESATIVADO';
