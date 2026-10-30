import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

function normalizarNomeBusca(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export async function executarSeedMunicipios(databaseUrl?: string): Promise<number> {
  const url = databaseUrl || process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL não configurada.');
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    const totalAtual = await prisma.municipio.count();
    if (totalAtual >= 5570) {
      console.log(`Municípios já carregados (${totalAtual} registros encontrados).`);
      return totalAtual;
    }

    const caminhoCsv = path.resolve(__dirname, '../../prisma/dados/municipios.csv');
    const caminhoCsvDist = path.resolve(__dirname, '../prisma/dados/municipios.csv');
    const caminhoReal = fs.existsSync(caminhoCsv)
      ? caminhoCsv
      : fs.existsSync(caminhoCsvDist)
        ? caminhoCsvDist
        : path.resolve(process.cwd(), 'prisma/dados/municipios.csv');

    if (!fs.existsSync(caminhoReal)) {
      throw new Error(`Arquivo de municípios não encontrado em: ${caminhoReal}`);
    }

    const conteudo = fs.readFileSync(caminhoReal, 'utf8').trim().split('\n');
    const registros = conteudo.slice(1).map((linha) => {
      const [codigoStr, nome, uf, latStr, lonStr, capStr] = linha.split(',');
      return {
        codigoIbge: Number.parseInt(codigoStr, 10),
        nome: nome.trim(),
        uf: uf.trim().toUpperCase(),
        latitude: latStr.trim(),
        longitude: lonStr.trim(),
        capital: capStr.trim() === '1' || capStr.trim().toLowerCase() === 'true',
        nomeBusca: normalizarNomeBusca(nome),
      };
    });

    const tamanhoLote = 1000;
    for (let i = 0; i < registros.length; i += tamanhoLote) {
      const lote = registros.slice(i, i + tamanhoLote);
      await prisma.municipio.createMany({
        data: lote,
        skipDuplicates: true,
      });
    }

    const totalFinal = await prisma.municipio.count();
    console.log(`Carga de municípios concluída: ${totalFinal} municípios no banco de dados.`);
    return totalFinal;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  executarSeedMunicipios().catch((erro: unknown) => {
    console.error(`Erro ao carregar municípios: ${erro instanceof Error ? erro.message : String(erro)}`);
    process.exit(1);
  });
}
