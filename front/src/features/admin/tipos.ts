/** Contratos das APIs do admin (f7-22): atenção, financeiro, contratações e agenda. */
export type PrioridadeAtencao = 'ALTA' | 'MEDIA' | 'BAIXA';

export interface ItemAtencao {
  id: string;
  tipo: 'FORNECEDOR_PENDENTE' | 'VERIFICACAO_PENDENTE' | 'DENUNCIA_ABERTA' | 'OCORRENCIA_ABERTA' | 'PAGAMENTO_VENCIDO' | 'EVENTO_PROXIMO_PENDENTE' | 'REPASSE_A_LIBERAR';
  prioridade: PrioridadeAtencao;
  titulo: string;
  descricao: string;
  prazo: string | null;
  link: string;
  criadoEm: string;
}

export interface ContadoresAtencao {
  fornecedoresAguardando: number;
  verificacoesPendentes: number;
  denunciasAbertas: number;
  ocorrenciasAbertas: number;
  pagamentosVencidos: number;
  eventosComPendencia: number;
  repassesALiberar: number;
  total: number;
}

export interface Atencao {
  contadores: ContadoresAtencao;
  itens: ItemAtencao[];
}

export interface ResumoFinanceiro {
  periodo: string;
  totais: { emCustodia: number; aLiberar: number; liberado: number; reembolsado: number; creditosEmitidos: number; creditosUsados: number; multas: number; taxaPlataforma: number };
  series: Array<{ data: string; liberado: number; reembolsado: number }>;
}

export interface Movimento {
  id: string;
  data: string;
  contratacaoId: string;
  tipo: string;
  valor: number;
  status: string;
  forma: string | null;
  recibo: string | null;
  evento: { id: string; nome: string; data: string | null };
  organizador: { id: string; nome: string; email: string };
  fornecedor: { id: string; nomeComercial: string };
}

export type Risco = 'SALDO_VENCIDO' | 'EVENTO_PROXIMO_PENDENTE' | 'OCORRENCIA_ABERTA' | 'MUDANCA_DATA_PENDENTE' | 'FORNECEDOR_SUSPENSO';

export interface ContratacaoAdmin {
  id: string;
  status: string;
  valor: number;
  valorSinal: number;
  saldoRestante: number;
  saldoVenceEm: string | null;
  criadoEm: string;
  evento: { id: string; nome: string; data: string | null; cidade: string | null; uf: string | null };
  organizador: { id: string; nome: string; email: string };
  fornecedor: { id: string; nomeComercial: string; statusAprovacao: string };
  riscos: Risco[];
}

export interface EventoAgenda {
  id: string;
  nome: string;
  data: string;
  cidade: string | null;
  uf: string | null;
  organizador: { id: string; nome: string };
  totalContratacoesAtivas: number;
  valorTotalContratado: number;
  contratacoes: Array<{ id: string; fornecedor: string; valor: number; saldoVencido: boolean; temOcorrencia: boolean }>;
  alertas: string[];
}

export interface Agenda {
  de: string;
  ate: string;
  totalEventos: number;
  eventos: EventoAgenda[];
}

export const ROTULO_RISCO: Record<Risco, string> = {
  SALDO_VENCIDO: 'Saldo vencido',
  EVENTO_PROXIMO_PENDENTE: 'Evento próximo com pendência',
  OCORRENCIA_ABERTA: 'Ocorrência aberta',
  MUDANCA_DATA_PENDENTE: 'Mudança de data pendente',
  FORNECEDOR_SUSPENSO: 'Fornecedor suspenso',
};

export const PERIODOS = { '7d': '7 dias', '30d': '30 dias', '90d': '90 dias', '12m': '12 meses' } as const;
export type Periodo = keyof typeof PERIODOS;
export const periodoValido = (v?: string): Periodo => (v && v in PERIODOS ? (v as Periodo) : '30d');

export const brl = (n: number): string => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
