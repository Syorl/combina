/**
 * Combina Agora (modo "pra agora", estilo iFood): tipos do contrato em `docs/combina-agora.md`.
 * Valores monetários chegam como string decimal ("49.90") e datas como ISO.
 */
type Decimal = string;

export type CategoriaAgora = 'COMIDA' | 'BEBIDA' | 'GELO_CARVAO' | 'SOM_LUZ' | 'DOCES_BOLO' | 'RESERVA_BAR' | 'UTILIDADES' | 'OUTROS';
export type ModoAgora = 'ENTREGA' | 'RETIRADA' | 'RESERVA';
export type TipoItemAgora = 'PRODUTO' | 'RESERVA';
export type StatusPedidoAgora = 'AGUARDANDO' | 'ACEITO' | 'PREPARANDO' | 'A_CAMINHO' | 'PRONTO' | 'CONCLUIDO' | 'RECUSADO' | 'EXPIRADO' | 'CANCELADO';
export type StatusChamadoAgora = 'ABERTO' | 'ATENDIDO' | 'EXPIRADO' | 'CANCELADO';
export type SeloAgora = 'RESPONDE_RAPIDO' | 'SUPER_FORNECEDOR' | 'ORGANIZADOR_CONFIAVEL';
export type EtiquetaAvaliacaoCliente = 'PONTUAL' | 'GELADA' | 'QUENTINHA' | 'BEM_EMBALADO' | 'ATENDIMENTO_TOP' | 'CAPRICHADO';

/** Fornecedor aberto agora (`GET /agora/abertos`). */
export interface FornecedorAberto {
  id: string;
  nomeComercial: string;
  logoUrl: string | null;
  capaUrl?: string | null;
  categoria?: string | null;
  categoriasAgora?: CategoriaAgora[];
  bairro?: string | null;
  distanciaKm: number | null;
  notaMedia: number | null;
  totalAvaliacoes?: number;
  selos: SeloAgora[];
  tempoPreparoMin: number | null;
  taxaEntrega: Decimal;
  pedidoMinimo: Decimal | null;
  fechaEm: string;
  entrega: boolean;
  retirada: boolean;
  raioKm?: number;
}

export interface HorarioReserva {
  horario: string; // "20:00"
  vagas: number;
}

export interface ItemAgora {
  id: string;
  nome: string;
  descricao: string | null;
  preco: Decimal;
  unidade: string;
  fotoUrl: string | null;
  categoria: CategoriaAgora;
  tempoPreparoMin: number | null;
  estoque: number | null;
  tipo: TipoItemAgora;
  horarios?: HorarioReserva[];
  /** Avaliação dos itens (f8-07): só aparece o que já foi revelado (duplo-cego). */
  notaMedia?: number | null;
  totalAvaliacoes?: number;
  selos?: SeloItemAgora[];
  comentarios?: ComentarioItem[];
}

export type SeloItemAgora = 'MAIS_PEDIDO' | 'FAVORITO_GALERA';

export interface ComentarioItem {
  id?: string;
  /** Só o primeiro nome e a inicial ("Marina A."). */
  autor: string;
  nota: number;
  comentario: string | null;
  resposta?: string | null;
  criadoEm: string;
}

/** `GET /agora/fornecedores/:id/cardapio`. */
export interface CardapioAgora {
  fornecedor: FornecedorAberto & { descricao?: string | null; aberto?: boolean };
  itens: ItemAgora[];
}

export interface OfertaRelampago {
  id: string;
  titulo: string;
  descricao: string | null;
  perfilFornecedorId: string;
  nomeFornecedor: string;
  logoUrl?: string | null;
  itemId: string | null;
  precoPromocional: Decimal | null;
  percentualDesconto: number | null;
  precoOriginal?: Decimal | null;
  minimoPessoas: number | null;
  validaAte: string;
  distanciaKm?: number | null;
}

export interface ComboAgora {
  id: string;
  nome: string;
  descricao?: string;
  icone?: string;
  categorias: CategoriaAgora[];
}

export interface LinhaCalculo {
  chave: string;
  rotulo: string;
  quantidade: number;
  unidade: string;
  categoria?: CategoriaAgora;
}

export interface ResultadoCalculo {
  pessoas: number;
  horas: number;
  itens: LinhaCalculo[];
}

/** Rascunho de `POST /agora/interpretar`: sempre para o usuário confirmar. */
export interface RascunhoAgora {
  texto?: string;
  pessoas: number | null;
  categorias: CategoriaAgora[];
  horario: string | null; // ISO
  modo: ModoAgora | null;
  combo?: string | null;
  termos?: string[];
}

export interface HistoricoPedido {
  status: StatusPedidoAgora;
  em: string;
  por?: string | null;
}

export interface ItemDoPedido {
  itemId: string | null;
  nome: string;
  quantidade: number;
  precoUnitario: Decimal;
  observacao?: string | null;
}

export interface PedidoAgora {
  id: string;
  status: StatusPedidoAgora;
  modo: ModoAgora;
  fornecedor: { id: string; nomeComercial: string; logoUrl: string | null };
  itens: ItemDoPedido[];
  subtotal?: Decimal;
  taxaEntrega: Decimal;
  /** Desconto do cupom e prêmio do cartão fidelidade, calculados no servidor. */
  desconto?: Decimal;
  descontoFidelidade?: Decimal;
  total: Decimal;
  pessoas: number | null;
  horario: string | null;
  endereco?: string | null;
  bairro?: string | null;
  observacao: string | null;
  motivo?: string | null;
  criadoEm: string;
  expiraEm: string | null;
  historico: HistoricoPedido[];
  /** Já avaliei? (cliente) */
  avaliado?: boolean;
  chamadoId?: string | null;
}

export interface RespostaChamado {
  perfilFornecedorId: string;
  nomeComercial: string;
  valor: Decimal | null;
  respondidoEm: string | null;
  visto?: boolean;
  vencedor?: boolean;
}

export interface ChamadoAgora {
  id: string;
  status: StatusChamadoAgora;
  descricao: string;
  categorias: CategoriaAgora[];
  pessoas: number | null;
  horario: string | null;
  orcamentoMaximo: Decimal | null;
  criadoEm: string;
  expiraEm: string;
  convidados: RespostaChamado[];
  pedidoId: string | null;
}

export interface UltimoRepetivel {
  pedidoOriginalId: string;
  fornecedor: { id: string; nomeComercial: string; logoUrl: string | null; aberto?: boolean };
  modo: ModoAgora;
  itens: Array<{ itemId: string; nome: string; quantidade: number; preco: Decimal; ativo?: boolean }>;
  total?: Decimal;
}
