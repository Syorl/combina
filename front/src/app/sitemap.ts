import type { MetadataRoute } from 'next';
import { caminhoCidade, caminhoLoja, slugDaCategoria, todosFornecedores } from '@/features/publico/dados';
import { SITE_URL } from '@/lib/site';

// Gerado a cada pedido (lê SITE_URL em tempo de execução); as chamadas à API ficam em cache por 10 min (REVALIDAR_S).
export const dynamic = 'force-dynamic';

/**
 * Páginas públicas: início, cada loja e cada vitrine cidade/categoria que tenha ao menos um fornecedor
 * (derivadas da própria lista, para não anunciar página vazia). Se a API ainda exigir login, só o início entra.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fornecedores = await todosFornecedores();
  const vitrines = new Set<string>();
  for (const f of fornecedores) {
    const cidade = caminhoCidade(f.uf, f.cidade);
    vitrines.add(cidade);
    for (const s of f.servicos) vitrines.add(`${cidade}/${slugDaCategoria(s.categoria)}`);
  }
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    ...[...vitrines].map((c) => ({ url: `${SITE_URL}${c}`, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...fornecedores.map((f) => ({ url: `${SITE_URL}${caminhoLoja(f.id)}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
