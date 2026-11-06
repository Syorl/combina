import type { CategoriaAgora, ComboAgora, EtiquetaAvaliacaoCliente, LinhaCalculo, ModoAgora, SeloAgora, StatusPedidoAgora } from '@/types/agora';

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
  { id: 'happy-hour-firma', nome: 'Happy hour da firma', descricao: 'Mesa no bar ou petiscos', icone: '🍻', categorias: ['RESERVA_BAR', 'BEBIDA', 'COMIDA'] },
  { id: 'aniversario-surpresa', nome: 'Aniversário surpresa hoje', descricao: 'Bolo, doces e refri', icone: '🎂', categorias: ['DOCES_BOLO', 'BEBIDA', 'UTILIDADES'] },
  { id: 'churrasco-ultima-hora', nome: 'Churrasco de última hora', descricao: 'Carne, carvão e gelo', icone: '🔥', categorias: ['COMIDA', 'GELO_CARVAO', 'BEBIDA'] },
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
  if (combo === 'churrasco-ultima-hora') return linhas.filter((l) => l.chave !== 'pizzas');
  if (combo && combo !== 'churrasco-ultima-hora') return linhas.filter((l) => l.chave !== 'carne' && l.chave !== 'carvao');
  return linhas;
}

/** Pedido terminado (não muda mais). */
export const FINAIS: StatusPedidoAgora[] = ['CONCLUIDO', 'RECUSADO', 'EXPIRADO', 'CANCELADO'];
