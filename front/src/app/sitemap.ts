import type { MetadataRoute } from 'next';
import { caminhoCidade, caminhoLoja, categoriaDoSlug, listarVitrines, paraSlug, slugDaCategoria, todosFornecedores } from '@/features/publico/dados';
import type { Categoria } from '@/types/dominio';
import { CATEGORIAS } from '@/lib/formatar';
import { SITE_URL } from '@/lib/site';

// Gerado a cada pedido (lê SITE_URL em tempo de execução); as chamadas à API ficam em cache por 10 min (REVALIDAR_S).
export const dynamic = 'force-dynamic';

const ehCategoria = (c: string): c is Categoria => c in CATEGORIAS;

/**
 * Páginas públicas: início, cada vitrine com fornecedor (cidade, cidade + categoria e cidade + categoria + bairro,
 * vindas de `/publico/vitrines`) e cada loja. Página vazia nunca é anunciada.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [vitrines, fornecedores] = await Promise.all([listarVitrines(), todosFornecedores()]);
  const caminhos = new Map<string, number>();
  const anotar = (c: string, prioridade: number) => caminhos.set(c, Math.max(caminhos.get(c) ?? 0, prioridade));
  for (const v of vitrines) {
    if (v.totalFornecedores < 1 || !ehCategoria(v.categoria)) continue;
    const cidade = caminhoCidade(v.uf, v.cidade);
    const comCategoria = `${cidade}/${slugDaCategoria(v.categoria)}`;
    anotar(cidade, 0.8);
    anotar(comCategoria, 0.8);
    if (v.bairro) anotar(`${comCategoria}/${paraSlug(v.bairro)}`, 0.7);
  }
  // Garante que a categoria do slug volta à mesma chave (evita anunciar URL que a página não resolve).
  const validas = [...caminhos].filter(([c]) => {
    const partes = c.split('/');
    return partes.length < 5 || categoriaDoSlug(partes[4]) !== null;
  });
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    ...validas.map(([c, priority]) => ({ url: `${SITE_URL}${c}`, changeFrequency: 'daily' as const, priority })),
    ...fornecedores.map((f) => ({ url: `${SITE_URL}${caminhoLoja(f.id)}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
