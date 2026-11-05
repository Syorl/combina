import { PaginaAcesso, type BuscaAcesso } from '@/features/auth/pagina-acesso';

export const metadata = { title: 'Entrar' };

export default async function Login({ searchParams }: { searchParams: Promise<BuscaAcesso> }) {
  return <PaginaAcesso aba="entrar" modo="pagina" busca={await searchParams} />;
}
