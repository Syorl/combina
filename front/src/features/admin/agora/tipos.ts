export interface FornecedorAberto {
  id: string;
  nomeComercial: string;
  bairroNome: string | null;
  capacidade: number;
  pedidosEmAndamento: number;
  abertoAte: string | null;
}

export interface PedidoAoVivo {
  id: string;
  codigoCurto: string;
  clienteNome: string;
  fornecedorNome: string;
  bairroNome: string | null;
  status: string;
  total: string;
  criadoEm: string;
  minutosAguardando?: number;
  alertaAtraso?: boolean;
}

export interface ChamadoEmAndamento {
  id: string;
  codigoCurto: string;
  clienteNome: string;
  categoria: string;
  status: string;
  totalRespostas: number;
  criadoEm: string;
}

export interface PainelAoVivoDados {
  fornecedoresAbertos: FornecedorAberto[];
  pedidosHoje: {
    total: number;
    porStatus: Record<string, number>;
    recentes: PedidoAoVivo[];
  };
  chamadosEmAndamento: ChamadoEmAndamento[];
}

export interface BairroCalor {
  bairroId: string;
  bairroNome: string;
  totalPedidos: number;
  faturamentoTotal: string;
  intensidade: number;
}

export interface CategoriaPedida {
  categoria: string;
  total: number;
  porcentagem: number;
}

export interface PainelMetricasDados {
  pedidosPorHora: Array<{ hora: number; total: number }>;
  tempoMedioAceiteMin: number;
  taxaRecusaPct: number;
  taxaExpiracaoPct: number;
  taxaCancelamentoEmCimaDaHoraPct: number;
  categoriasMaisPedidas: CategoriaPedida[];
  mapaCalorBairros: BairroCalor[];
}

export interface FornecedorAtencao {
  id: string;
  nomeComercial: string;
  bairroNome: string | null;
  totalPedidos: number;
  totalRecusas: number;
  totalExpiracoes: number;
  taxaProblemaPct: number;
}

export interface AvaliacaoDenunciada {
  id: string;
  itemNome?: string;
  autorNome: string;
  fornecedorNome: string;
  nota: number;
  comentario: string | null;
  motivoDenuncia?: string;
  criadoEm: string;
  ocultada?: boolean;
}

export interface OfertaAtiva {
  id: string;
  fornecedorNome: string;
  titulo: string;
  precoPromocional: string | null;
  descontoPercentual: number | null;
  validaAte: string;
  minutosRestantes: number;
}

export interface PainelQualidadeDados {
  fornecedoresAtencao: FornecedorAtencao[];
  avaliacoesItensDenunciadas: AvaliacaoDenunciada[];
  ofertasAtivas: OfertaAtiva[];
}
