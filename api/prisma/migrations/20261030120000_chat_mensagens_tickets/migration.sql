-- AlterEnum
ALTER TYPE "TipoNotificacao" ADD VALUE 'MENSAGEM_RECEBIDA';

-- CreateTable
CREATE TABLE "mensagens" (
    "id" UUID NOT NULL,
    "solicitacao_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "texto" VARCHAR(2000) NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lida_em" TIMESTAMPTZ(3),

    CONSTRAINT "mensagens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets_socket" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "usado_em" TIMESTAMPTZ(3),
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tickets_socket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mensagens_solicitacao_id_criado_em_idx" ON "mensagens"("solicitacao_id", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "tickets_socket_token_hash_key" ON "tickets_socket"("token_hash");

-- CreateIndex
CREATE INDEX "tickets_socket_expira_em_idx" ON "tickets_socket"("expira_em");

-- AddForeignKey
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_solicitacao_id_fkey" FOREIGN KEY ("solicitacao_id") REFERENCES "solicitacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets_socket" ADD CONSTRAINT "tickets_socket_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

