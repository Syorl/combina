-- CreateEnum
CREATE TYPE "AcaoAuditoria" AS ENUM ('LOGIN_OK', 'LOGIN_FALHA', 'CADASTRO', 'RECUPERACAO_SOLICITADA', 'RECUPERACAO_CONCLUIDA', 'SENHA_ALTERADA', 'ADMIN_FORNECEDOR_APROVADO', 'ADMIN_FORNECEDOR_REJEITADO', 'ADMIN_FORNECEDOR_SUSPENSO', 'ADMIN_USUARIO_BLOQUEADO', 'ADMIN_USUARIO_DESBLOQUEADO', 'ADMIN_DENUNCIA_DECIDIDA', 'PROPOSTA_ACEITA', 'CONTRATACAO_CANCELADA', 'EVENTO_CANCELADO', 'EQUIPE_CONVITE', 'EQUIPE_ACEITE', 'EQUIPE_RECUSA', 'EQUIPE_REMOCAO', 'EQUIPE_SAIDA');

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "bloqueado_em" TIMESTAMPTZ(3),
ADD COLUMN     "motivo_bloqueio" VARCHAR(500),
ADD COLUMN     "versao_sessao" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "registros_auditoria" (
    "id" UUID NOT NULL,
    "acao" "AcaoAuditoria" NOT NULL,
    "ator_id" UUID,
    "alvo_tipo" VARCHAR(40),
    "alvo_id" UUID,
    "ip" VARCHAR(45),
    "detalhes" JSONB,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registros_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "registros_auditoria_criado_em_idx" ON "registros_auditoria"("criado_em");

-- CreateIndex
CREATE INDEX "registros_auditoria_ator_id_criado_em_idx" ON "registros_auditoria"("ator_id", "criado_em");

-- CreateIndex
CREATE INDEX "registros_auditoria_acao_criado_em_idx" ON "registros_auditoria"("acao", "criado_em");


-- Auditoria imutável: o banco recusa UPDATE e DELETE de linhas, mesmo vindos de bug ou injeção na aplicação.
-- (Trigger em vez de role sem permissão: a role exigiria um usuário de banco separado e complicaria as migrations,
-- que rodam como dono da tabela. TRUNCATE não dispara trigger de linha, então a limpeza dos testes continua funcionando;
-- quem é dono do banco ainda pode remover o trigger, o que é uma ação de infraestrutura, não da aplicação.)
CREATE FUNCTION auditoria_imutavel() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'registros_auditoria é imutável: % não permitido', TG_OP USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER registros_auditoria_imutavel
  BEFORE UPDATE OR DELETE ON "registros_auditoria"
  FOR EACH ROW EXECUTE FUNCTION auditoria_imutavel();
