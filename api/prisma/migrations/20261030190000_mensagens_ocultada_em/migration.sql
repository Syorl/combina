-- Garante a coluna de moderação em "mensagens" em bancos novos (a migration 20261030015419 roda antes de a tabela existir).
-- Em bancos que já a tinham, não faz nada.
ALTER TABLE "mensagens" ADD COLUMN IF NOT EXISTS "ocultada_em" TIMESTAMPTZ(3);
