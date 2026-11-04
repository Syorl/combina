import 'dotenv/config';
import { execSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { executarSeedMunicipios } from '../../src/scripts/seed-municipios';

const urlBancoTeste = process.env.DATABASE_URL_TEST;

if (!urlBancoTeste) {
  throw new Error(
    'DATABASE_URL_TEST não está definida. Defina a variável de ambiente DATABASE_URL_TEST apontando para o banco de dados de teste (ex.: postgresql://eventos_test:eventos_test@localhost:5433/eventos_test).',
  );
}

const nomeBanco = decodeURIComponent(new URL(urlBancoTeste).pathname.replace(/^\//, ''));
if (!nomeBanco.toLowerCase().includes('test')) {
  throw new Error(
    `Recusando rodar: o banco de DATABASE_URL_TEST ("${nomeBanco}") não contém "test" no nome. Estes testes apagam todas as tabelas; aponte para um banco exclusivo de teste (ex.: eventos_test).`,
  );
}

process.env.DATABASE_URL = urlBancoTeste;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'segredo-de-teste-para-jwt-com-minimo-de-32-caracteres';
process.env.GEOCODIFICACAO_ATIVA = 'false';

let prismaClient: PrismaClient | null = null;

export function obterPrismaClient(): PrismaClient {
  if (!prismaClient) {
    prismaClient = new PrismaClient({
      adapter: new PrismaPg({ connectionString: urlBancoTeste }),
    });
  }
  return prismaClient;
}

export async function limparTabelas(): Promise<void> {
  const prisma = obterPrismaClient();
  const tabelas: Array<{ tablename: string }> = await prisma.$queryRawUnsafe(`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'municipios');
  `);
  if (tabelas.length > 0) {
    const nomes = tabelas.map((t) => `"${t.tablename}"`).join(', ');
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${nomes} CASCADE;`);
  }
}

beforeAll(async () => {
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: urlBancoTeste },
    stdio: 'pipe',
  });
  await limparTabelas();
  await executarSeedMunicipios(urlBancoTeste);
});

afterEach(async () => {
  await limparTabelas();
});

afterAll(async () => {
  if (prismaClient) {
    await prismaClient.$disconnect();
  }
});
