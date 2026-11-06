-- CreateEnum
CREATE TYPE "CategoriaAgora" AS ENUM ('COMIDA', 'BEBIDA', 'GELO_CARVAO', 'SOM_LUZ', 'DOCES_BOLO', 'RESERVA_BAR', 'UTILIDADES', 'OUTROS');

-- CreateEnum
CREATE TYPE "TipoItemAgora" AS ENUM ('PRODUTO', 'RESERVA');

-- CreateEnum
CREATE TYPE "ModoPedidoAgora" AS ENUM ('ENTREGA', 'RETIRADA', 'RESERVA');

-- CreateEnum
CREATE TYPE "StatusPedidoAgora" AS ENUM ('AGUARDANDO', 'ACEITO', 'PREPARANDO', 'A_CAMINHO', 'PRONTO', 'CONCLUIDO', 'RECUSADO', 'EXPIRADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "StatusChamadoAgora" AS ENUM ('ABERTO', 'ATENDIDO', 'EXPIRADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "EtiquetaAvaliacaoAgora" AS ENUM ('PONTUAL', 'GELADA', 'QUENTINHA', 'BEM_EMBALADO', 'ATENDIMENTO_TOP', 'CAPRICHADO', 'EDUCADO', 'PONTUAL_NA_RETIRADA', 'ENDERECO_CERTO', 'PAGOU_CERTINHO');

-- CreateEnum
CREATE TYPE "PapelCancelamentoAgora" AS ENUM ('CLIENTE', 'FORNECEDOR', 'SISTEMA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoNotificacao" ADD VALUE 'AGORA_PEDIDO_RECEBIDO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'AGORA_PEDIDO_ATUALIZADO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'AGORA_CHAMADO_RECEBIDO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'AGORA_CHAMADO_ATENDIDO';
ALTER TYPE "TipoNotificacao" ADD VALUE 'AGORA_OFERTA_PERTO';

-- AlterTable
ALTER TABLE "anexos_mensagem" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "perfis_fornecedor" ADD COLUMN     "demo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "disponibilidades_agora" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "aberto" BOOLEAN NOT NULL DEFAULT false,
    "aberto_ate" TIMESTAMPTZ(3),
    "raio_km" INTEGER NOT NULL DEFAULT 10,
    "capacidade_pedidos_simultaneos" INTEGER NOT NULL DEFAULT 5,
    "entrega" BOOLEAN NOT NULL DEFAULT true,
    "retirada" BOOLEAN NOT NULL DEFAULT true,
    "taxa_entrega" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "pedido_minimo" DECIMAL(10,2),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "disponibilidades_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_agora" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "tipo" "TipoItemAgora" NOT NULL DEFAULT 'PRODUTO',
    "categoria" "CategoriaAgora" NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "descricao" TEXT,
    "preco" DECIMAL(10,2) NOT NULL,
    "unidade" VARCHAR(50) NOT NULL DEFAULT 'un',
    "foto_url" VARCHAR(255),
    "tempo_preparo_min" INTEGER NOT NULL DEFAULT 30,
    "estoque_dia" INTEGER,
    "horarios" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "vagas_por_horario" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "itens_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedidos_agora" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "chamado_origem_id" UUID,
    "modo" "ModoPedidoAgora" NOT NULL,
    "status" "StatusPedidoAgora" NOT NULL DEFAULT 'AGUARDANDO',
    "endereco" VARCHAR(255),
    "bairro_id" UUID,
    "municipio_id" INTEGER,
    "horario_desejado" VARCHAR(50),
    "numero_pessoas" INTEGER,
    "observacao" TEXT,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "taxa_entrega" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(10,2) NOT NULL,
    "expira_em" TIMESTAMPTZ(3),
    "motivo_recusa" TEXT,
    "motivo_cancelamento" TEXT,
    "cancelado_por" "PapelCancelamentoAgora",
    "cancelamento_em_cima_da_hora" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pedidos_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_pedido_agora" (
    "id" UUID NOT NULL,
    "pedido_id" UUID NOT NULL,
    "item_agora_id" UUID,
    "nome" VARCHAR(120) NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "preco_unitario" DECIMAL(10,2) NOT NULL,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "observacao" TEXT,

    CONSTRAINT "itens_pedido_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historicos_pedido_agora" (
    "id" UUID NOT NULL,
    "pedido_id" UUID NOT NULL,
    "status_anterior" "StatusPedidoAgora",
    "status_novo" "StatusPedidoAgora" NOT NULL,
    "autor_id" UUID,
    "autor_descricao" VARCHAR(50),
    "motivo" TEXT,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historicos_pedido_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chamados_agora" (
    "id" UUID NOT NULL,
    "cliente_id" UUID NOT NULL,
    "descricao" TEXT NOT NULL,
    "categorias" "CategoriaAgora"[],
    "numero_pessoas" INTEGER,
    "horario_desejado" VARCHAR(50),
    "bairro_id" UUID,
    "municipio_id" INTEGER,
    "endereco" VARCHAR(255),
    "orcamento_maximo" DECIMAL(10,2),
    "status" "StatusChamadoAgora" NOT NULL DEFAULT 'ABERTO',
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "fornecedor_vencedor_id" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "chamados_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "respostas_chamado_agora" (
    "id" UUID NOT NULL,
    "chamado_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "valor" DECIMAL(10,2),
    "aceito" BOOLEAN NOT NULL DEFAULT false,
    "venceu" BOOLEAN NOT NULL DEFAULT false,
    "respondido_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "respostas_chamado_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupos_agora" (
    "id" UUID NOT NULL,
    "organizador_id" UUID NOT NULL,
    "codigo" VARCHAR(64) NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "pedido_id" UUID,
    "chamado_id" UUID,
    "prazo_votacao_min" INTEGER NOT NULL DEFAULT 15,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "empresa" BOOLEAN NOT NULL DEFAULT false,
    "nome_empresa" VARCHAR(120),
    "limite_por_pessoa" DECIMAL(10,2),
    "divisao_manual" JSONB,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "grupos_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opcoes_grupo_agora" (
    "id" UUID NOT NULL,
    "grupo_id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opcoes_grupo_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participantes_grupo_agora" (
    "id" UUID NOT NULL,
    "grupo_id" UUID NOT NULL,
    "apelido" VARCHAR(40) NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "opcao_votada_id" UUID,
    "presenca" VARCHAR(20),
    "preferencia" VARCHAR(80),
    "valor_individual" DECIMAL(10,2),
    "acertou" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "participantes_grupo_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avaliacoes_agora" (
    "id" UUID NOT NULL,
    "pedido_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "autor_papel" "PerfilUsuario" NOT NULL,
    "nota" INTEGER NOT NULL,
    "etiquetas" "EtiquetaAvaliacaoAgora"[],
    "comentario" VARCHAR(280),
    "revelada" BOOLEAN NOT NULL DEFAULT false,
    "revelada_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avaliacoes_agora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ofertas_agora" (
    "id" UUID NOT NULL,
    "perfil_fornecedor_id" UUID NOT NULL,
    "item_agora_id" UUID,
    "titulo" VARCHAR(60) NOT NULL,
    "descricao" VARCHAR(200) NOT NULL,
    "preco_promocional" DECIMAL(10,2),
    "desconto_percentual" INTEGER,
    "minimo_pessoas" INTEGER,
    "valida_ate" TIMESTAMPTZ(3) NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ofertas_agora_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "disponibilidades_agora_perfil_fornecedor_id_key" ON "disponibilidades_agora"("perfil_fornecedor_id");

-- CreateIndex
CREATE INDEX "disponibilidades_agora_aberto_aberto_ate_idx" ON "disponibilidades_agora"("aberto", "aberto_ate");

-- CreateIndex
CREATE INDEX "itens_agora_perfil_fornecedor_id_ativo_idx" ON "itens_agora"("perfil_fornecedor_id", "ativo");

-- CreateIndex
CREATE INDEX "itens_agora_categoria_ativo_idx" ON "itens_agora"("categoria", "ativo");

-- CreateIndex
CREATE INDEX "pedidos_agora_cliente_id_status_idx" ON "pedidos_agora"("cliente_id", "status");

-- CreateIndex
CREATE INDEX "pedidos_agora_perfil_fornecedor_id_status_idx" ON "pedidos_agora"("perfil_fornecedor_id", "status");

-- CreateIndex
CREATE INDEX "pedidos_agora_status_expira_em_idx" ON "pedidos_agora"("status", "expira_em");

-- CreateIndex
CREATE INDEX "pedidos_agora_criado_em_idx" ON "pedidos_agora"("criado_em");

-- CreateIndex
CREATE INDEX "itens_pedido_agora_pedido_id_idx" ON "itens_pedido_agora"("pedido_id");

-- CreateIndex
CREATE INDEX "itens_pedido_agora_item_agora_id_idx" ON "itens_pedido_agora"("item_agora_id");

-- CreateIndex
CREATE INDEX "historicos_pedido_agora_pedido_id_idx" ON "historicos_pedido_agora"("pedido_id");

-- CreateIndex
CREATE INDEX "historicos_pedido_agora_autor_id_idx" ON "historicos_pedido_agora"("autor_id");

-- CreateIndex
CREATE INDEX "chamados_agora_cliente_id_status_idx" ON "chamados_agora"("cliente_id", "status");

-- CreateIndex
CREATE INDEX "chamados_agora_status_expira_em_idx" ON "chamados_agora"("status", "expira_em");

-- CreateIndex
CREATE INDEX "respostas_chamado_agora_perfil_fornecedor_id_idx" ON "respostas_chamado_agora"("perfil_fornecedor_id");

-- CreateIndex
CREATE UNIQUE INDEX "respostas_chamado_agora_chamado_id_perfil_fornecedor_id_key" ON "respostas_chamado_agora"("chamado_id", "perfil_fornecedor_id");

-- CreateIndex
CREATE UNIQUE INDEX "grupos_agora_codigo_key" ON "grupos_agora"("codigo");

-- CreateIndex
CREATE INDEX "grupos_agora_codigo_idx" ON "grupos_agora"("codigo");

-- CreateIndex
CREATE INDEX "grupos_agora_organizador_id_idx" ON "grupos_agora"("organizador_id");

-- CreateIndex
CREATE UNIQUE INDEX "opcoes_grupo_agora_grupo_id_perfil_fornecedor_id_key" ON "opcoes_grupo_agora"("grupo_id", "perfil_fornecedor_id");

-- CreateIndex
CREATE INDEX "participantes_grupo_agora_grupo_id_idx" ON "participantes_grupo_agora"("grupo_id");

-- CreateIndex
CREATE UNIQUE INDEX "participantes_grupo_agora_grupo_id_token_hash_key" ON "participantes_grupo_agora"("grupo_id", "token_hash");

-- CreateIndex
CREATE INDEX "avaliacoes_agora_pedido_id_idx" ON "avaliacoes_agora"("pedido_id");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_agora_pedido_id_autor_id_key" ON "avaliacoes_agora"("pedido_id", "autor_id");

-- CreateIndex
CREATE INDEX "ofertas_agora_perfil_fornecedor_id_ativa_valida_ate_idx" ON "ofertas_agora"("perfil_fornecedor_id", "ativa", "valida_ate");

-- AddForeignKey
ALTER TABLE "disponibilidades_agora" ADD CONSTRAINT "disponibilidades_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_agora" ADD CONSTRAINT "itens_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_agora" ADD CONSTRAINT "pedidos_agora_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_agora" ADD CONSTRAINT "pedidos_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_agora" ADD CONSTRAINT "pedidos_agora_bairro_id_fkey" FOREIGN KEY ("bairro_id") REFERENCES "bairros"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_agora" ADD CONSTRAINT "pedidos_agora_chamado_origem_id_fkey" FOREIGN KEY ("chamado_origem_id") REFERENCES "chamados_agora"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_pedido_agora" ADD CONSTRAINT "itens_pedido_agora_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_pedido_agora" ADD CONSTRAINT "itens_pedido_agora_item_agora_id_fkey" FOREIGN KEY ("item_agora_id") REFERENCES "itens_agora"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historicos_pedido_agora" ADD CONSTRAINT "historicos_pedido_agora_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historicos_pedido_agora" ADD CONSTRAINT "historicos_pedido_agora_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamados_agora" ADD CONSTRAINT "chamados_agora_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamados_agora" ADD CONSTRAINT "chamados_agora_bairro_id_fkey" FOREIGN KEY ("bairro_id") REFERENCES "bairros"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas_chamado_agora" ADD CONSTRAINT "respostas_chamado_agora_chamado_id_fkey" FOREIGN KEY ("chamado_id") REFERENCES "chamados_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "respostas_chamado_agora" ADD CONSTRAINT "respostas_chamado_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos_agora" ADD CONSTRAINT "grupos_agora_organizador_id_fkey" FOREIGN KEY ("organizador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos_agora" ADD CONSTRAINT "grupos_agora_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos_agora"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupos_agora" ADD CONSTRAINT "grupos_agora_chamado_id_fkey" FOREIGN KEY ("chamado_id") REFERENCES "chamados_agora"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opcoes_grupo_agora" ADD CONSTRAINT "opcoes_grupo_agora_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opcoes_grupo_agora" ADD CONSTRAINT "opcoes_grupo_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participantes_grupo_agora" ADD CONSTRAINT "participantes_grupo_agora_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "grupos_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_agora" ADD CONSTRAINT "avaliacoes_agora_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos_agora"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_agora" ADD CONSTRAINT "avaliacoes_agora_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ofertas_agora" ADD CONSTRAINT "ofertas_agora_perfil_fornecedor_id_fkey" FOREIGN KEY ("perfil_fornecedor_id") REFERENCES "perfis_fornecedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ofertas_agora" ADD CONSTRAINT "ofertas_agora_item_agora_id_fkey" FOREIGN KEY ("item_agora_id") REFERENCES "itens_agora"("id") ON DELETE SET NULL ON UPDATE CASCADE;
