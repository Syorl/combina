import 'server-only';
import { API_URL } from '@/lib/config';
import { CATEGORIAS } from '@/lib/formatar';
import type { Categoria, DisponibilidadeMes, FornecedorPublico, Pacote, Pagina } from '@/types/dominio';

/**
 * Dados das páginas públicas (SEO). Diferente de `chamarApi`: nunca manda o cookie de sessão nem lê cabeçalhos
 * do pedido, então a mesma página serve a qualquer visitante e pode ficar em cache (ISR) por alguns minutos.
 */
export const REVALIDAR_S = 600;

export interface Publica<T> {
  ok: boolean;
  status: number;
  dados: T | null;
}

async function buscarPublica<T>(caminho: string, query: Record<string, string | number | undefined> = {}): Promise<Publica<T>> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') params.set(k, String(v));
  const qs = params.toString();
  try {
    const r = await fetch(`${API_URL}${caminho}${qs ? `?${qs}` : ''}`, { next: { revalidate: REVALIDAR_S } });
    if (!r.ok) return { ok: false, status: r.status, dados: null };
    return { ok: true, status: r.status, dados: (await r.json()) as T };
  } catch {
    return { ok: false, status: 0, dados: null };
  }
}

/** "São Paulo" → "sao-paulo". */
export function paraSlug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'] as const;

export function lerUf(bruto: string): string | null {
  const uf = bruto.toUpperCase();
  return (UFS as readonly string[]).includes(uf) && bruto === bruto.toLowerCase() ? uf : null;
}

const SLUG_CATEGORIA = Object.fromEntries(Object.entries(CATEGORIAS).map(([chave, nome]) => [paraSlug(nome), chave as Categoria])) as Record<string, Categoria>;

export const categoriaDoSlug = (slug: string): Categoria | null => SLUG_CATEGORIA[slug] ?? null;
export const slugDaCategoria = (c: Categoria): string => paraSlug(CATEGORIAS[c]);
export const TODAS_CATEGORIAS = Object.keys(CATEGORIAS) as Categoria[];

export interface Cidade {
  codigoIbge: number;
  nome: string;
  uf: string;
  latitude: number;
  longitude: number;
}

/** Resolve "sp" + "sao-paulo" pelo município do IBGE (rota pública de localidades); `null` se não existir. */
export async function resolverCidade(uf: string, slug: string): Promise<Cidade | null> {
  if (!/^[a-z0-9-]{3,100}$/.test(slug)) return null;
  const r = await buscarPublica<Cidade[]>('/localidades', { busca: slug.replace(/-/g, ' ') });
  return r.dados?.find((c) => c.uf === uf && paraSlug(c.nome) === slug) ?? null;
}

export interface Bairro {
  id: string;
  nome: string;
}

export async function resolverBairro(municipioId: number, slug: string): Promise<Bairro | null> {
  if (!/^[a-z0-9-]{2,120}$/.test(slug)) return null;
  const r = await buscarPublica<Bairro[]>('/localidades/bairros', { municipioId, busca: slug.replace(/-/g, ' ') });
  return r.dados?.find((b) => paraSlug(b.nome) === slug) ?? null;
}

/** Fornecedores aprovados que atendem o município. `restrito` = a API ainda exige login para esta rota. */
export async function listarFornecedores(filtro: { municipioId: number; categoria?: Categoria; bairroId?: string; pagina?: number }): Promise<{ restrito: boolean; pagina: Pagina<FornecedorPublico> | null }> {
  const r = await buscarPublica<Pagina<FornecedorPublico>>('/fornecedores', { ...filtro, porPagina: 24 });
  return { restrito: r.status === 401 || r.status === 403, pagina: r.dados };
}

export async function buscarLoja(id: string): Promise<{ restrito: boolean; status: number; loja: FornecedorPublico | null }> {
  const r = await buscarPublica<FornecedorPublico>(`/fornecedores/${id}`);
  return { restrito: r.status === 401 || r.status === 403, status: r.status, loja: r.dados };
}

/** Pacotes ativos e disponibilidade do mês: rotas públicas da API (f7-01), sem motivo de bloqueio. */
export async function buscarPacotes(id: string): Promise<Pacote[]> {
  return (await buscarPublica<Pacote[]>(`/fornecedores/${id}/pacotes`)).dados ?? [];
}

export async function buscarDisponibilidade(id: string, mes: string): Promise<DisponibilidadeMes | null> {
  return (await buscarPublica<DisponibilidadeMes>(`/fornecedores/${id}/disponibilidade`, { mes })).dados;
}

/** Varredura para o sitemap: só lê enquanto a rota responde, com teto de páginas. */
export async function todosFornecedores(maxPaginas = 20): Promise<FornecedorPublico[]> {
  const todos: FornecedorPublico[] = [];
  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const r = await buscarPublica<Pagina<FornecedorPublico>>('/fornecedores', { pagina, porPagina: 50 });
    if (!r.dados) break;
    todos.push(...r.dados.dados);
    if (pagina >= r.dados.totalPaginas) break;
  }
  return todos;
}

export const caminhoCidade = (uf: string, cidade: string) => `/fornecedores/${uf.toLowerCase()}/${paraSlug(cidade)}`;
export const caminhoLoja = (id: string) => `/fornecedores/loja/${id}`;
