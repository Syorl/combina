import { PaginaAcesso, type BuscaAcesso } from '@/features/auth/pagina-acesso';

/** Rota interceptada: abre o popup de entrar por cima da página de onde a pessoa veio. */
export default async function LoginPopup({ searchParams }: { searchParams: Promise<BuscaAcesso> }) {
  return <PaginaAcesso aba="entrar" modo="rota" busca={await searchParams} />;
}
