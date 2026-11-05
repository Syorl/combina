import { PaginaAcesso, type BuscaAcesso } from '@/features/auth/pagina-acesso';

/** Rota interceptada: abre o popup de criar conta por cima da página de onde a pessoa veio. */
export default async function CadastroPopup({ searchParams }: { searchParams: Promise<BuscaAcesso> }) {
  return <PaginaAcesso aba="cadastro" modo="rota" busca={await searchParams} />;
}
