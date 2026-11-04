-- Logo e capa próprias do fornecedor (caminho `/arquivos/marca/<uuid>.webp`).
ALTER TABLE "perfis_fornecedor" ADD COLUMN "logo_url" VARCHAR(120);
ALTER TABLE "perfis_fornecedor" ADD COLUMN "capa_url" VARCHAR(120);
