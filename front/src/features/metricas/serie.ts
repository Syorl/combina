import type { PontoSerieFornecedor } from '@/types/dominio';

export type Periodo = '30d' | '90d' | '12m';
export const PERIODOS: Array<[Periodo, string, string]> = [
  ['30d', '30 dias', 'aos 30 dias anteriores'],
  ['90d', '90 dias', 'aos 90 dias anteriores'],
  ['12m', '12 meses', 'aos 12 meses anteriores'],
];
/** Para comparar com o período anterior, pedimos o dobro de dias (`?dias=`) e separamos a metade mais antiga. */
export const DIAS_DOBRO: Record<Periodo, number> = { '30d': 60, '90d': 180, '12m': 730 };

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export interface Balde {
  chave: string;
  rotulo: string;
  visitas: number;
  pedidos: number;
  propostasAceitas: number;
  faturamento: number;
}

/** Chaves de dia (AAAA-MM-DD, UTC como a API) ou de mês (AAAA-MM), da mais antiga para a mais recente. */
function chaves(periodo: Periodo, deslocamento: number, agora: Date): string[] {
  const lista: string[] = [];
  if (periodo === '12m') {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i - deslocamento * 12, 1));
      lista.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    }
    return lista;
  }
  const n = periodo === '30d' ? 30 : 90;
  for (let i = n - 1; i >= 0; i--) lista.push(new Date(agora.getTime() - (i + deslocamento * n) * 86_400_000).toISOString().slice(0, 10));
  return lista;
}

function rotular(chave: string): string {
  const [, m, d] = chave.split('-');
  return d ? `${Number(d)} ${MESES[Number(m) - 1]}` : `${MESES[Number(m) - 1]}/${chave.slice(2, 4)}`;
}

/** A série da API só traz buckets com movimento: aqui viram uma grade contínua, com zero onde não houve nada. */
export function preencher(series: PontoSerieFornecedor[], periodo: Periodo, agora: Date, deslocamento = 0): Balde[] {
  const mapa = new Map(series.map((p) => [p.data, p]));
  return chaves(periodo, deslocamento, agora).map((chave) => {
    const p = mapa.get(chave);
    return { chave, rotulo: rotular(chave), visitas: p?.visitas ?? 0, pedidos: p?.pedidos ?? 0, propostasAceitas: p?.propostasAceitas ?? 0, faturamento: p ? Number(p.faturamento) : 0 };
  });
}

export function somar(baldes: Balde[]) {
  return baldes.reduce(
    (t, b) => ({ visitas: t.visitas + b.visitas, pedidos: t.pedidos + b.pedidos, propostasAceitas: t.propostasAceitas + b.propostasAceitas, faturamento: t.faturamento + b.faturamento }),
    { visitas: 0, pedidos: 0, propostasAceitas: 0, faturamento: 0 },
  );
}

/** Variação em %; `null` quando não há base (período anterior zerado). */
export function variacao(atual: number, anterior: number): number | null {
  if (anterior === 0) return atual === 0 ? 0 : null;
  return Math.round(((atual - anterior) / anterior) * 100);
}
