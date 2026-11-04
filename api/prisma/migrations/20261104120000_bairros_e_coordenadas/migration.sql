-- CreateEnum
CREATE TYPE "FonteBairro" AS ENUM ('NOMINATIM', 'CIDADE');

-- CreateTable
CREATE TABLE "bairros" (
    "id" UUID NOT NULL,
    "municipio_id" INTEGER NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "nome_busca" VARCHAR(120) NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "fonte" "FonteBairro" NOT NULL DEFAULT 'NOMINATIM',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bairros_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bairros_municipio_id_idx" ON "bairros"("municipio_id");
CREATE INDEX "bairros_nome_busca_idx" ON "bairros"("nome_busca");
CREATE UNIQUE INDEX "bairros_municipio_id_nome_busca_key" ON "bairros"("municipio_id", "nome_busca");

-- AddForeignKey
ALTER TABLE "bairros" ADD CONSTRAINT "bairros_municipio_id_fkey" FOREIGN KEY ("municipio_id") REFERENCES "municipios"("codigo_ibge") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable Eventos
ALTER TABLE "eventos" ADD COLUMN "bairro_id" UUID;
CREATE INDEX "eventos_bairro_id_idx" ON "eventos"("bairro_id");
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_bairro_id_fkey" FOREIGN KEY ("bairro_id") REFERENCES "bairros"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable PerfisFornecedor
ALTER TABLE "perfis_fornecedor" ADD COLUMN "bairro_id" UUID;

-- Migrar bairros de perfis_fornecedor existentes para a tabela bairros
INSERT INTO "bairros" ("id", "municipio_id", "nome", "nome_busca", "latitude", "longitude", "fonte", "criado_em")
SELECT
    gen_random_uuid(),
    pf.municipio_id,
    TRIM(pf.bairro),
    unaccent(lower(TRIM(pf.bairro))),
    m.latitude,
    m.longitude,
    'CIDADE'::"FonteBairro",
    CURRENT_TIMESTAMP
FROM "perfis_fornecedor" pf
INNER JOIN "municipios" m ON m.codigo_ibge = pf.municipio_id
WHERE pf.bairro IS NOT NULL AND TRIM(pf.bairro) <> ''
ON CONFLICT ("municipio_id", "nome_busca") DO NOTHING;

-- Atualizar bairro_id em perfis_fornecedor
UPDATE "perfis_fornecedor" pf
SET "bairro_id" = b.id
FROM "bairros" b
WHERE pf.bairro IS NOT NULL
  AND TRIM(pf.bairro) <> ''
  AND b.municipio_id = pf.municipio_id
  AND b.nome_busca = unaccent(lower(TRIM(pf.bairro)));

-- Dropar coluna antiga bairro
ALTER TABLE "perfis_fornecedor" DROP COLUMN "bairro";

CREATE INDEX "perfis_fornecedor_bairro_id_idx" ON "perfis_fornecedor"("bairro_id");
ALTER TABLE "perfis_fornecedor" ADD CONSTRAINT "perfis_fornecedor_bairro_id_fkey" FOREIGN KEY ("bairro_id") REFERENCES "bairros"("id") ON DELETE SET NULL ON UPDATE CASCADE;
