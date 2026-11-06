-- CreateEnum
CREATE TYPE "RespostaConvidado" AS ENUM ('PENDENTE', 'CONFIRMADO', 'TALVEZ', 'RECUSADO');

-- AlterTable
ALTER TABLE "eventos" ADD COLUMN     "convite_codigo" VARCHAR(16),
ADD COLUMN     "convite_mensagem" VARCHAR(500);

-- CreateTable
CREATE TABLE "convidados" (
    "id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "contato" VARCHAR(254),
    "grupo" VARCHAR(40),
    "acompanhantes_permitidos" INTEGER NOT NULL DEFAULT 0,
    "acompanhantes" INTEGER NOT NULL DEFAULT 0,
    "restricao_alimentar" VARCHAR(200),
    "resposta" "RespostaConvidado" NOT NULL DEFAULT 'PENDENTE',
    "respondido_em" TIMESTAMPTZ(3),
    "checkin_em" TIMESTAMPTZ(3),
    "checkin_por_id" UUID,
    "lembrete_enviado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "convidados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tokens_convidado" (
    "id" UUID NOT NULL,
    "convidado_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tokens_convidado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "convidados_evento_id_resposta_idx" ON "convidados"("evento_id", "resposta");

-- CreateIndex
CREATE UNIQUE INDEX "tokens_convidado_token_hash_key" ON "tokens_convidado"("token_hash");

-- CreateIndex
CREATE INDEX "tokens_convidado_convidado_id_idx" ON "tokens_convidado"("convidado_id");

-- CreateIndex
CREATE UNIQUE INDEX "eventos_convite_codigo_key" ON "eventos"("convite_codigo");

-- AddForeignKey
ALTER TABLE "convidados" ADD CONSTRAINT "convidados_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tokens_convidado" ADD CONSTRAINT "tokens_convidado_convidado_id_fkey" FOREIGN KEY ("convidado_id") REFERENCES "convidados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

