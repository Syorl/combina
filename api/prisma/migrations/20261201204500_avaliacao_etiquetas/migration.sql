-- AlterTable
ALTER TABLE "avaliacoes" ADD COLUMN     "etiquetas" TEXT[] DEFAULT ARRAY[]::TEXT[];
