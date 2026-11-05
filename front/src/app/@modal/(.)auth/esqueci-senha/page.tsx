import { PaginaAcesso, type BuscaAcesso } from '@/features/auth/pagina-acesso';

/** Rota interceptada: recuperar senha no mesmo popup. */
export default async function EsqueciSenhaPopup({ searchParams }: { searchParams: Promise<BuscaAcesso> }) {
  return <PaginaAcesso aba="esqueci" modo="rota" busca={await searchParams} />;
}
