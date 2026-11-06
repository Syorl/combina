import type { CategoriaAgora, ComboAgora, EtiquetaAvaliacaoCliente, LinhaCalculo, ModoAgora, SeloAgora, StatusPedidoAgora } from '@/types/agora-cliente';

export const CATEGORIAS_AGORA: Record<CategoriaAgora, { rotulo: string; emoji: string }> = {
  COMIDA: { rotulo: 'Comida', emoji: '🍕' },
  BEBIDA: { rotulo: 'Bebida', emoji: '🍺' },
  GELO_CARVAO: { rotulo: 'Gelo e carvão', emoji: '🧊' },
  SOM_LUZ: { rotulo: 'Som e luz', emoji: '🔊' },
  DOCES_BOLO: { rotulo: 'Doces e bolo', emoji: '🎂' },
  RESERVA_BAR: { rotulo: 'Mesa em bar', emoji: '🍻' },
  UTILIDADES: { rotulo: 'Utilidades', emoji: '🧺' },
  OUTROS: { rotulo: 'Outros', emoji: '✨' },
};

export const LISTA_CATEGORIAS = Object.keys(CATEGORIAS_AGORA) as CategoriaAgora[];

export const ehCategoria = (v: unknown): v is CategoriaAgora => typeof v === 'string' && v in CATEGORIAS_AGORA;

export const MODOS_AGORA: Record<ModoAgora, string> = { ENTREGA: 'Entrega', RETIRADA: 'Retirada', RESERVA: 'Reserva' };
export const ehModo = (v: unknown): v is ModoAgora => v === 'ENTREGA' || v === 'RETIRADA' || v === 'RESERVA';

export const SELOS_AGORA: Record<SeloAgora, { rotulo: string; dica: string }> = {
  RESPONDE_RAPIDO: { rotulo: 'Responde rápido', dica: 'Costuma aceitar pedidos em menos de 5 minutos.' },
  SUPER_FORNECEDOR: { rotulo: 'Super fornecedor', dica: 'Nota 4,8 ou mais e quase nenhum cancelamento.' },
  ORGANIZADOR_CONFIAVEL: { rotulo: 'Cliente confiável', dica: 'Bem avaliado e sem sumiços.' },
};

export const STATUS_PEDIDO_AGORA: Record<StatusPedidoAgora, string> = {
  AGUARDANDO: 'Aguardando o fornecedor',
  ACEITO: 'Aceito',
  PREPARANDO: 'Preparando',
  A_CAMINHO: 'A caminho',
  PRONTO: 'Pronto',
  CONCLUIDO: 'Concluído',
  RECUSADO: 'Recusado',
  EXPIRADO: 'Expirado',
  CANCELADO: 'Cancelado',
};

export const ETIQUETAS_CLIENTE: Record<EtiquetaAvaliacaoCliente, string> = {
  PONTUAL: 'Pontual',
  GELADA: 'Bem gelada',
  QUENTINHA: 'Quentinha',
  BEM_EMBALADO: 'Bem embalado',
  ATENDIMENTO_TOP: 'Atendimento top',
  CAPRICHADO: 'Caprichado',
};

/** Combos fixos (iguais aos da API; usados se `GET /agora/combos` falhar). */
export const COMBOS_PADRAO: ComboAgora[] = [
  { id: 'resenha-em-casa', nome: 'Resenha em casa', descricao: 'Pizza, cerveja e gelo', icone: '🍕', categorias: ['COMIDA', 'BEBIDA', 'GELO_CARVAO'] },
  { id: 'happy-hour-da-firma', nome: 'Happy hour da firma', descricao: 'Mesa no bar ou petiscos', icone: '🍻', categorias: ['RESERVA_BAR', 'BEBIDA', 'COMIDA'] },
  { id: 'aniversario-surpresa-hoje', nome: 'Aniversário surpresa hoje', descricao: 'Bolo, doces e refri', icone: '🎂', categorias: ['DOCES_BOLO', 'BEBIDA', 'UTILIDADES'] },
  { id: 'churrasco-de-ultima-hora', nome: 'Churrasco de última hora', descricao: 'Carne, carvão e gelo', icone: '🔥', categorias: ['COMIDA', 'GELO_CARVAO', 'BEBIDA'] },
  { id: 'noite-de-jogo', nome: 'Noite de jogo', descricao: 'Petisco, bebida e som', icone: '🎮', categorias: ['COMIDA', 'BEBIDA', 'SOM_LUZ'] },
];

/** Emoji de um combo vindo da API (que pode trazer um nome de ícone em vez de emoji). */
export function emojiDoCombo(combo: ComboAgora): string {
  if (combo.icone && /\p{Extended_Pictographic}/u.test(combo.icone)) return combo.icone;
  return COMBOS_PADRAO.find((c) => c.id === combo.id || c.nome === combo.nome)?.icone ?? CATEGORIAS_AGORA[combo.categorias[0] ?? 'OUTROS'].emoji;
}

/**
 * Mesmas regras da calculadora da API (docs/combina-agora.md), para a prévia instantânea enquanto
 * o servidor responde ou se ele estiver fora do ar.
 */
export function calcularLocal(pessoas: number, horas: number, combo?: string | null): LinhaCalculo[] {
  const p = Math.max(1, Math.round(pessoas));
  const h = Math.max(1, Math.round(horas));
  const latas = p * 3 + p * Math.max(0, h - 2);
  const carneKg = Math.round(p * 0.4 * 10) / 10;
  const linhas: LinhaCalculo[] = [
    { chave: 'pizzas', rotulo: 'Pizzas grandes', quantidade: Math.ceil(p / 3), unidade: 'pizza', categoria: 'COMIDA' },
    { chave: 'latas', rotulo: 'Latas', quantidade: latas, unidade: 'lata', categoria: 'BEBIDA' },
    { chave: 'gelo', rotulo: 'Gelo (5 kg)', quantidade: Math.ceil(latas / 20), unidade: 'saco', categoria: 'GELO_CARVAO' },
    { chave: 'carne', rotulo: 'Carne', quantidade: carneKg, unidade: 'kg', categoria: 'COMIDA' },
    { chave: 'carvao', rotulo: 'Carvão', quantidade: Math.ceil(carneKg), unidade: 'kg', categoria: 'GELO_CARVAO' },
    { chave: 'refrigerante', rotulo: 'Refrigerante', quantidade: Math.round(p * 0.6 * 10) / 10, unidade: 'litro', categoria: 'BEBIDA' },
  ];
  if (combo === 'churrasco-de-ultima-hora') return linhas.filter((l) => l.chave !== 'pizzas');
  if (combo && combo !== 'churrasco-de-ultima-hora') return linhas.filter((l) => l.chave !== 'carne' && l.chave !== 'carvao');
  return linhas;
}

/** Combo como a API manda (`categoriasSugeridas`) ou no formato do front (`categorias`). */
export function normalizarCombo(c: Partial<ComboAgora> & { categoriasSugeridas?: unknown }): ComboAgora | null {
  if (!c?.id || !c.nome) return null;
  const cats = (Array.isArray(c.categorias) ? c.categorias : Array.isArray(c.categoriasSugeridas) ? c.categoriasSugeridas : []).filter(ehCategoria);
  return { id: String(c.id), nome: String(c.nome), descricao: c.descricao, icone: c.icone, categorias: cats };
}

const EXTENSO: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, meia: 0.5 };

/**
 * O interpretador devolve o horário como o trecho da frase ("em 1 hora", "às 19h", "20:30") ou já em ISO.
 * Converte para ISO no fuso do navegador (hoje; se a hora já passou, amanhã). Sem horário reconhecível: null.
 */
export function horarioDaFrase(trecho: string | null | undefined, agora = new Date()): string | null {
  if (!trecho) return null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(trecho) && !Number.isNaN(Date.parse(trecho))) return new Date(trecho).toISOString();
  const t = trecho.toLowerCase();
  const rel = t.match(/\b(?:em|daqui(?:\s+a)?|dentro\s+de)\s+(\d+|uma|um|duas|dois|meia)\s*(horas?|hrs?|h|minutos?|mins?|min)\b/);
  if (rel) {
    const n = /^\d+$/.test(rel[1]) ? Number(rel[1]) : (EXTENSO[rel[1]] ?? 1);
    const minutos = rel[2].startsWith('h') ? n * 60 : n;
    return new Date(agora.getTime() + minutos * 60_000).toISOString();
  }
  // "19:30", "19h", "19h30" (o "h" não pode ser começo de palavra, como em "8 hoje").
  const exata = t.match(/\b([0-2]?\d)(?::([0-5]\d)|\s*h([0-5]\d)?(?![a-zà-ú]))/) ?? t.match(/(?:^|\s)(?:às|as)\s+([0-2]?\d)\b/);
  if (exata) {
    const h = Number(exata[1]);
    const m = Number(exata[2] ?? exata[3] ?? 0);
    if (h > 23) return null;
    const d = new Date(agora);
    d.setHours(h, m, 0, 0);
    if (d.getTime() < agora.getTime() - 60_000) d.setDate(d.getDate() + 1);
    return d.toISOString();
  }
  return null;
}

/** Pedido terminado (não muda mais). */
export const FINAIS: StatusPedidoAgora[] = ['CONCLUIDO', 'RECUSADO', 'EXPIRADO', 'CANCELADO'];
