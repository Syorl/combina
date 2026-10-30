import 'server-only';
import { chamarApi } from '@/lib/api';
import type { ItemFavorito, Pagina } from '@/types/dominio';

/** Ids dos fornecedores favoritados pelo organizador (até 50; falha = nenhum marcado, a tela segue funcionando). */
export async function idsFavoritos(): Promise<Set<string>> {
  const r = await chamarApi<Pagina<ItemFavorito>>('/favoritos', { query: { porPagina: 50 } });
  return new Set(r.ok ? (r.dados?.dados ?? []).map((f) => f.fornecedor.id) : []);
}
