import { PaginaAcesso, type BuscaAcesso } from '@/features/auth/pagina-acesso';

export const metadata = { title: 'Recuperar senha' };

export default async function EsqueciSenha({ searchParams }: { searchParams: Promise<BuscaAcesso> }) {
  return <PaginaAcesso aba="esqueci" modo="pagina" busca={await searchParams} />;
}
