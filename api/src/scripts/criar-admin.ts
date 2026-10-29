import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { gerarHashSenha } from '../shared/utils/senha';

const TAMANHO_MINIMO_SENHA = 12;

async function main(): Promise<void> {
  const { ADMIN_NOME, ADMIN_EMAIL, ADMIN_SENHA, DATABASE_URL } = process.env;
  const faltando = Object.entries({ ADMIN_NOME, ADMIN_EMAIL, ADMIN_SENHA, DATABASE_URL })
    .filter(([, valor]) => !valor)
    .map(([nome]) => nome);
  if (faltando.length > 0) {
    throw new Error(`Variáveis obrigatórias ausentes: ${faltando.join(', ')}`);
  }
  if (ADMIN_SENHA!.length < TAMANHO_MINIMO_SENHA) {
    throw new Error(`ADMIN_SENHA deve ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres`);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL! }) });
  try {
    const email = ADMIN_EMAIL!.trim().toLowerCase();
    const existente = await prisma.usuario.findUnique({ where: { email } });
    if (existente) {
      console.log(`Já existe um usuário com o e-mail ${email}; nada foi alterado.`);
      return;
    }
    await prisma.usuario.create({
      data: { nome: ADMIN_NOME!, email, senhaHash: await gerarHashSenha(ADMIN_SENHA!), perfil: 'ADMIN' },
    });
    console.log(`Administrador ${email} criado.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(`Erro: ${erro instanceof Error ? erro.message : String(erro)}`);
  process.exit(1);
});
