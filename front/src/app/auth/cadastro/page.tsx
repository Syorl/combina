import { PaginaAcesso, type BuscaAcesso } from '@/features/auth/pagina-acesso';

export const metadata = { title: 'Criar conta' };

export default async function Cadastro({ searchParams }: { searchParams: Promise<BuscaAcesso> }) {
  return <PaginaAcesso aba="cadastro" modo="pagina" busca={await searchParams} />;
}
