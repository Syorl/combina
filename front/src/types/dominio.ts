import type { CATEGORIAS, STATUS_APROVACAO, STATUS_PROPOSTA, STATUS_SOLICITACAO } from '@/lib/formatar';

export type Categoria = keyof typeof CATEGORIAS;
export type StatusSolicitacao = keyof typeof STATUS_SOLICITACAO;
export type StatusProposta = keyof typeof STATUS_PROPOSTA;
export type StatusAprovacao = keyof typeof STATUS_APROVACAO;

/** Decimais chegam da API como string ("4500.50"). */
export type Decimal = string;

export interface Pagina<T> {
  dados: T[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}

export interface Evento {
  id: string;
  nome: string;
  descricao: string | null;
  data: string;
  cidade: string;
  uf: string;
  endereco: string | null;
  convidadosEstimados: number | null;
  status: 'ATIVO' | 'CANCELADO';
}

export interface Servico {
  id: string;
  categoria: Categoria;
  titulo: string;
  descricao: string;
  precoBase: Decimal | null;
  ativo?: boolean;
}

export interface FornecedorPublico {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  cancelamentosPeloFornecedor: number;
  notaMedia: number | null;
  totalAvaliacoes: number;
  servicos: Servico[];
}

export interface PerfilFornecedor {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  telefone: string | null;
  statusAprovacao: StatusAprovacao;
  motivoStatus: string | null;
}

export interface Proposta {
  id: string;
  solicitacaoId: string;
  valor: Decimal;
  descricao: string;
  validaAte: string;
  status: StatusProposta;
  criadoEm: string;
}

export interface Solicitacao {
  id: string;
  eventoId: string;
  perfilFornecedorId: string;
  servicoId: string | null;
  mensagem: string;
  status: StatusSolicitacao;
  motivoRecusa: string | null;
  criadoEm: string;
  evento: {
    id: string;
    nome: string;
    data: string;
    cidade: string;
    uf: string;
    convidadosEstimados?: number | null;
    organizador?: { nome: string; notaMedia?: number | null; totalAvaliacoes?: number };
  };
  /** Presente na visão do organizador. */
  perfilFornecedor?: { id: string; nomeComercial: string; cidade: string; uf: string };
  servico: Servico | null;
  propostas: Proposta[];
}

export interface Pagamento {
  id: string;
  tipo: 'PAGAMENTO' | 'REEMBOLSO';
  valor: Decimal;
  status: string;
  modo: string;
  criadoEm: string;
}

export interface Contratacao {
  id: string;
  eventoId: string;
  valor: Decimal;
  status: 'ATIVA' | 'CANCELADA';
  criadoEm: string;
  canceladoPor: 'ORGANIZADOR' | 'FORNECEDOR' | null;
  motivoCancelamento: string | null;
  canceladaEm: string | null;
  avaliacoes: Avaliacao[];
  evento: {
    id: string;
    nome: string;
    data: string;
    cidade: string;
    uf: string;
    endereco: string | null;
    organizador: { nome: string };
  };
  perfilFornecedor: { id: string; nomeComercial: string; cidade: string; uf: string; telefone: string | null };
  proposta: { id: string; solicitacaoId: string; descricao: string; validaAte: string };
  pagamentos: Pagamento[];
}

export interface Avaliacao {
  id: string;
  autor: 'ORGANIZADOR' | 'FORNECEDOR';
  nota: number;
  comentario: string | null;
  criadoEm: string;
}

export interface AvaliacaoDoFornecedor {
  id: string;
  nota: number;
  comentario: string | null;
  criadoEm: string;
  organizador: { primeiroNome: string };
}

export interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  link: string;
  lidaEm: string | null;
  criadoEm: string;
}

export interface MensagemChat {
  id: string;
  solicitacaoId: string;
  autor: 'ORGANIZADOR' | 'FORNECEDOR';
  texto: string;
  criadoEm: string;
  lidaEm: string | null;
}

export interface PaginaMensagens {
  dados: MensagemChat[];
  proximoCursor: string | null;
  podeEscrever: boolean;
}

export type StatusTarefa = 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDA';

export interface Tarefa {
  id: string;
  titulo: string;
  descricao: string | null;
  prazo: string | null;
  responsavelId: string | null;
  responsavelUsuario: { nome: string } | null;
  status: StatusTarefa;
}

export interface ItemCronograma {
  id: string;
  inicio: string;
  fim: string | null;
  atividade: string;
  local: string | null;
  observacao: string | null;
  origem: 'MANUAL' | 'CONTRATACAO';
}

export interface ResumoCategoria {
  categoria: Categoria;
  teto: Decimal | null;
  gasto: Decimal;
  saldo: Decimal | null;
}

export interface ResumoOrcamento {
  teto: Decimal | null;
  gastoTotal: Decimal;
  saldo: Decimal | null;
  categorias: ResumoCategoria[];
}

export interface GastoManual {
  id: string;
  descricao: string;
  categoria: Categoria;
  valor: Decimal;
  data: string;
}

export interface MembroEquipe {
  id: string;
  usuarioId: string;
  nome: string;
  status: 'CONVIDADO' | 'ATIVO';
  email?: string;
}

export interface EquipeEvento {
  dono: { usuarioId: string; nome: string };
  souDono: boolean;
  membros: MembroEquipe[];
}

export interface ConvitePendente {
  id: string;
  convidadoEm: string;
  evento: { id: string; nome: string; data: string; cidade: string; uf: string; organizador: { nome: string } };
}

export interface EventoDaEquipe {
  id: string;
  nome: string;
  data: string;
  cidade: string;
  uf: string;
  status: 'ATIVO' | 'CANCELADO';
  organizador: { nome: string };
}
