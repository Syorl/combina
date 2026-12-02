import type { Decimal } from './dominio';

/** Tipos do painel "Combina Agora" do fornecedor (contrato em docs/combina-agora.md). */

export type CategoriaAgora = 'COMIDA' | 'BEBIDA' | 'GELO_CARVAO' | 'SOM_LUZ' | 'DOCES_BOLO' | 'RESERVA_BAR' | 'UTILIDADES' | 'OUTROS';
export type TipoItemAgora = 'PRODUTO' | 'RESERVA';
export type ModoPedidoAgora = 'ENTREGA' | 'RETIRADA' | 'RESERVA';
export type StatusPedidoAgora = 'AGUARDANDO' | 'ACEITO' | 'PREPARANDO' | 'A_CAMINHO' | 'PRONTO' | 'CONCLUIDO' | 'RECUSADO' | 'EXPIRADO' | 'CANCELADO';
export type SeloAgora = 'RESPONDE_RAPIDO' | 'SUPER_FORNECEDOR' | 'ORGANIZADOR_CONFIAVEL';

export interface DisponibilidadeAgora {
  aberto: boolean;
  abertoAte: string | null;
  raioKm: number;
  capacidadePedidosSimultaneos: number;
  entrega: boolean;
  retirada: boolean;
  taxaEntrega: Decimal;
  pedidoMinimo: Decimal | null;
  /** Calculado pela API: aberto, dentro do prazo e com vaga na capacidade. */
  abertoAgora?: boolean;
  pedidosEmAndamento?: number;
}

export interface ItemAgora {
  id: string;
  tipo: TipoItemAgora;
  nome: string;
  descricao: string | null;
  preco: Decimal;
  unidade: string;
  categoria: CategoriaAgora;
  tempoPreparoMin: number;
  /** Nulo = sem limite. */
  estoqueDia: number | null;
  ativo: boolean;
  fotoUrl: string | null;
  /** Só em RESERVA. */
  horarios?: string[];
  vagasPorHorario?: number | null;
}

export interface ItemPedidoAgora {
  id: string;
  nome: string;
  quantidade: number;
  precoUnitario: Decimal;
  observacao: string | null;
}

export interface HistoricoPedidoAgora {
  status: StatusPedidoAgora;
  em: string;
  por?: string | null;
}

export interface PedidoAgora {
  id: string;
  status: StatusPedidoAgora;
  modo: ModoPedidoAgora;
  itens: ItemPedidoAgora[];
  total: Decimal;
  taxaEntrega?: Decimal;
  bairro?: string | { id?: string; nome: string } | null;
  endereco?: string | null;
  horario?: string | null;
  pessoas?: number | null;
  observacao?: string | null;
  clienteNome?: string | null;
  cliente?: { id?: string; nome?: string | null; telefone?: string | null } | null;
  clienteReputacao?: {
    notaMedia: number | null;
    totalAvaliacoes: number;
    novoNoCombina: boolean;
  };
  avaliadoPeloFornecedor?: boolean;
  minhaAvaliacao?: { nota: number; etiquetas: string[]; revelada: boolean } | null;
  avaliacaoDoCliente?: { nota: number; etiquetas: string[] } | null;
  criadoEm: string;
  /** Prazo de 10 min para aceitar; só em AGUARDANDO. */
  expiraEm: string | null;
  historico?: HistoricoPedidoAgora[];
}

export interface ChamadoAgora {
  id: string;
  descricao: string;
  categorias: CategoriaAgora[];
  pessoas: number | null;
  horario: string | null;
  bairro: string | null;
  orcamentoMaximo: Decimal | null;
  /** ABERTO (dá para responder), RESPONDIDO (já respondi), ATENDIDO_POR_OUTRO, EXPIRADO, CANCELADO. */
  situacao: 'ABERTO' | 'RESPONDIDO' | 'ATENDIDO_POR_OUTRO' | 'ATENDIDO_POR_MIM' | 'EXPIRADO' | 'CANCELADO';
  meuValor?: Decimal | null;
  expiraEm: string;
}

export interface OfertaAgora {
  id: string;
  titulo: string;
  descricao: string | null;
  itemId: string | null;
  precoPromocional: Decimal | null;
  descontoPercentual: number | null;
  minimoPessoas: number | null;
  validaAte: string;
}

export interface ResumoAgora {
  pedidosHoje: number;
  concluidosHoje?: number;
  faturamentoSimulado: Decimal;
  tempoMedioAceiteSeg: number | null;
  selos: SeloAgora[];
  cancelamentosEmCimaDaHora?: number;
}

export interface FilaAgora {
  pedidos: PedidoAgora[];
  chamados: ChamadoAgora[];
  ofertas: OfertaAgora[];
}

export const CATEGORIAS_AGORA: Record<CategoriaAgora, string> = {
  COMIDA: 'Comida',
  BEBIDA: 'Bebida',
  GELO_CARVAO: 'Gelo e carvão',
  SOM_LUZ: 'Som e luz',
  DOCES_BOLO: 'Doces e bolo',
  RESERVA_BAR: 'Reserva em bar',
  UTILIDADES: 'Utilidades',
  OUTROS: 'Outros',
};

export const STATUS_PEDIDO_AGORA: Record<StatusPedidoAgora, string> = {
  AGUARDANDO: 'Aguardando você',
  ACEITO: 'Aceito',
  PREPARANDO: 'Preparando',
  A_CAMINHO: 'A caminho',
  PRONTO: 'Pronto',
  CONCLUIDO: 'Concluído',
  RECUSADO: 'Recusado',
  EXPIRADO: 'Expirado',
  CANCELADO: 'Cancelado',
};

export const MODO_PEDIDO_AGORA: Record<ModoPedidoAgora, string> = { ENTREGA: 'Entrega', RETIRADA: 'Retirada', RESERVA: 'Reserva de mesa' };

/** Selos e como conquistar cada um (mesmas regras da especificação). */
export const SELOS_AGORA: Record<SeloAgora, { nome: string; como: string }> = {
  RESPONDE_RAPIDO: { nome: 'Responde rápido', como: 'Aceite ou recuse em menos de 5 minutos, em média, nos seus últimos 20 pedidos (mínimo de 5).' },
  SUPER_FORNECEDOR: { nome: 'Super fornecedor', como: 'Nota 4,8 ou mais com pelo menos 10 avaliações e menos de 5% de cancelamentos seus nos últimos 90 dias.' },
  ORGANIZADOR_CONFIAVEL: { nome: 'Organizador confiável', como: 'Selo dos clientes: nota 4,7 ou mais com 5 avaliações e nenhum cancelamento em cima da hora em 90 dias.' },
};

/** Próximo passo do pedido para quem prepara (entrega vai a caminho; retirada e reserva ficam prontas). */
export function proximoStatus(pedido: Pick<PedidoAgora, 'status' | 'modo'>): { status: StatusPedidoAgora; rotulo: string } | null {
  switch (pedido.status) {
    case 'ACEITO':
      return { status: 'PREPARANDO', rotulo: 'Começar a preparar' };
    case 'PREPARANDO':
      return pedido.modo === 'ENTREGA' ? { status: 'A_CAMINHO', rotulo: 'Saiu para entrega' } : { status: 'PRONTO', rotulo: pedido.modo === 'RESERVA' ? 'Mesa pronta' : 'Pronto para retirar' };
    case 'A_CAMINHO':
    case 'PRONTO':
      return { status: 'CONCLUIDO', rotulo: 'Concluir pedido' };
    default:
      return null;
  }
}

export const EM_ANDAMENTO: ReadonlySet<StatusPedidoAgora> = new Set(['ACEITO', 'PREPARANDO', 'A_CAMINHO', 'PRONTO']);

/** Críticas e elogios por item (adendo f8-07). Vale para itens do Agora, serviços e pacotes do fornecedor. */
export interface NotaItem {
  alvoId: string;
  tipo: 'ITEM_AGORA' | 'SERVICO' | 'PACOTE';
  nome: string;
  media: number | null;
  total: number;
  /** Média dos últimos 30 dias menos a dos 30 anteriores; nulo se não há base para comparar. */
  tendencia: number | null;
}

export interface AvaliacaoDeItem {
  id: string;
  alvoId: string;
  itemNome: string;
  nota: number;
  comentario: string | null;
  /** Primeiro nome e inicial. */
  autor: string;
  criadoEm: string;
  resposta: string | null;
  respondidaEm: string | null;
}

export interface CriticasItens {
  itens: NotaItem[];
  avaliacoes: AvaliacaoDeItem[];
}
