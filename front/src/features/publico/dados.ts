import 'server-only';
import { API_URL, INTERNO_SEGREDO } from '@/lib/config';
import { CATEGORIAS } from '@/lib/formatar';
import type { Categoria, Combo, DisponibilidadeMes, FornecedorPublico, Pacote, Pagina } from '@/types/dominio';

/**
 * Fornecedor como as rotas `/publico/*` devolvem (f7-08): sem favorito, contato, dono nem coordenadas.
 * `precoAPartirDe` é o menor preço entre os pacotes ativos.
 */
export type FornecedorVitrine = Omit<FornecedorPublico, 'latitude' | 'longitude' | 'distanciaKm' | 'favorito'> & {
  categoria?: Categoria | null;
  precoAPartirDe?: number | null;
};

/** Avaliação revelada e não ocultada pela moderação; o autor vem abreviado pela API ("Carlos S."). */
export interface AvaliacaoPublica {
  id: string;
  nota: number | string;
  comentario: string | null;
  resposta: string | null;
  respondidaEm: string | null;
  criadoEm: string;
  autorNome: string;
  organizador: { primeiroNome: string; nomeAbreviado: string; fotoUrl: string | null };
}

/** Recorte com fornecedores (uf, cidade, categoria e bairro), base do sitemap. */
export interface VitrinePublica {
  uf: string;
  cidade: string;
  categoria: string;
  bairro: string | null;
  totalFornecedores: number;
}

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
    const r = await fetch(`${API_URL}${caminho}${qs ? `?${qs}` : ''}`, { next: { revalidate: REVALIDAR_S }, headers: INTERNO_SEGREDO ? { 'X-Combina-Interno': INTERNO_SEGREDO } : undefined });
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

/** Fornecedores aprovados que atendem o município (rota pública, sem login). */
export async function listarFornecedores(filtro: { municipioId: number; categoria?: Categoria; bairroId?: string; pagina?: number }): Promise<{ falhou: boolean; pagina: Pagina<FornecedorVitrine> | null }> {
  const r = await buscarPublica<Pagina<FornecedorVitrine>>('/publico/fornecedores', { ...filtro, porPagina: 24 });
  return { falhou: !r.ok, pagina: r.dados };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function buscarLoja(id: string): Promise<{ status: number; loja: FornecedorVitrine | null }> {
  if (!UUID_RE.test(id)) return { status: 404, loja: null };
  const r = await buscarPublica<FornecedorVitrine>(`/publico/fornecedores/${encodeURIComponent(id)}`);
  return { status: r.status, loja: r.dados };
}

export interface RecomendacaoCoocorrencia {
  id: string;
  nomeComercial: string;
  descricao?: string;
  cidade: string;
  uf: string;
  logoUrl: string | null;
  capaUrl: string | null;
  verificado: boolean;
  notaMedia: number | null;
  totalAvaliacoes: number;
  categorias: string[];
}

export interface RespostaQuemContratou {
  fornecedorBase: {
    id: string;
    nomeComercial: string;
    cidade: string;
    uf: string;
  };
  fornecedoresRecomendados: RecomendacaoCoocorrencia[];
  categoriasRecomendadas: string[];
}

/** Coocorrência de contratações: quem contratou este fornecedor também contratou... */
export async function buscarQuemContratou(fornecedorId: string): Promise<RecomendacaoCoocorrencia[]> {
  const r = await buscarPublica<RespostaQuemContratou>(`/recomendacoes/quem-contratou/${fornecedorId}`);
  return r.dados?.fornecedoresRecomendados ?? [];
}

export async function listarAvaliacoes(id: string, pagina = 1): Promise<Pagina<AvaliacaoPublica> | null> {
  return (await buscarPublica<Pagina<AvaliacaoPublica>>(`/publico/fornecedores/${id}/avaliacoes`, { pagina, porPagina: 6 })).dados;
}

/** Pacotes ativos e disponibilidade do mês: rotas públicas da API (f7-01), sem motivo de bloqueio. */
export async function buscarPacotes(id: string): Promise<Pacote[]> {
  return (await buscarPublica<Pacote[]>(`/fornecedores/${id}/pacotes`)).dados ?? [];
}

/** Combos ativos de que a loja participa (f9-14). */
export async function buscarCombos(id: string): Promise<Combo[]> {
  const r = await buscarPublica<Combo[]>('/combos', { fornecedorId: id, limite: 6 });
  return Array.isArray(r.dados) ? r.dados : [];
}

export async function buscarDisponibilidade(id: string, mes: string): Promise<DisponibilidadeMes | null> {
  return (await buscarPublica<DisponibilidadeMes>(`/fornecedores/${id}/disponibilidade`, { mes })).dados;
}

/** Recortes com fornecedores, para o sitemap. */
export async function listarVitrines(): Promise<VitrinePublica[]> {
  return (await buscarPublica<VitrinePublica[]>('/publico/vitrines')).dados ?? [];
}

/** Lojas para o sitemap: lê enquanto a rota responde, com teto de páginas (a rota pública limita 30 pedidos/min). */
export async function todosFornecedores(maxPaginas = 10): Promise<FornecedorVitrine[]> {
  const todos: FornecedorVitrine[] = [];
  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const r = await buscarPublica<Pagina<FornecedorVitrine>>('/publico/fornecedores', { pagina, porPagina: 50 });
    if (!r.dados) break;
    todos.push(...r.dados.dados);
    if (pagina >= r.dados.totalPaginas) break;
  }
  return todos;
}

export const caminhoCidade = (uf: string, cidade: string) => `/fornecedores/${uf.toLowerCase()}/${paraSlug(cidade)}`;
export const caminhoLoja = (id: string) => `/fornecedores/loja/${id}`;
