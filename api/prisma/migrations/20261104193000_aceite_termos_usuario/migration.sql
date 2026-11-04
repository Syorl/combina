-- AlterTable usuarios
ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "aceite_termos_versao" VARCHAR(10);
ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "aceite_termos_em" TIMESTAMPTZ(3);
