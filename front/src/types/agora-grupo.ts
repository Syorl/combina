export type PresencaParticipante = 'VOU' | 'TALVEZ' | 'NAO_VOU';

export interface FornecedorOpcaoGrupo {
  id: string;
  nomeComercial: string;
  fotoUrl?: string | null;
  notaMedia?: number | null;
  distanciaKm?: number | null;
  tempoPreparoMin?: number | null;
  taxaEntrega?: string | null;
  precoAPartirDe?: string | null;
}

export interface OpcaoGrupo {
  id: string;
  grupoId: string;
  perfilFornecedorId: string;
  fornecedor: FornecedorOpcaoGrupo;
  totalVotos: number;
}

export interface ParticipanteGrupo {
  id: string;
  grupoId: string;
  apelido: string;
  opcaoVotadaId?: string | null;
  presenca?: PresencaParticipante | null;
  preferencia?: string | null;
  valorIndividual?: string | null;
  acertou: boolean;
  criadoEm: string;
}

export interface ItemDivisaoManual {
  participanteId: string;
  valor: number | string;
  acertou?: boolean;
}

export interface DivisaoConta {
  manual: boolean;
  itens: ItemDivisaoManual[];
}

export interface GrupoAgora {
  id: string;
  codigo: string;
  organizadorId: string;
  titulo: string;
  pedidoId?: string | null;
  chamadoId?: string | null;
  prazoVotacaoMin: number;
  expiraEm: string;
  empresa: boolean;
  nomeEmpresa?: string | null;
  limitePorPessoa?: string | null;
  divisaoManual?: Record<string, unknown> | ItemDivisaoManual[] | null;
  totalPedido?: string | null;
  opcoes: OpcaoGrupo[];
  participantes: ParticipanteGrupo[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface ConvitePublico {
  codigo: string;
  titulo: string;
  expiraEm: string;
  empresa: boolean;
  nomeEmpresa?: string | null;
  limitePorPessoa?: string | null;
  pedido?: {
    id: string;
    total: string;
    fornecedorNome: string;
    itens: Array<{ nome: string; quantidade: number; precoUnitario: string }>;
  } | null;
  opcoes: Array<{
    id: string;
    perfilFornecedorId: string;
    nomeComercial: string;
    fotoUrl?: string | null;
    notaMedia?: number | null;
    distanciaKm?: number | null;
    tempoPreparoMin?: number | null;
    precoAPartirDe?: string | null;
    votos: number;
  }>;
  participantes: Array<{
    id: string;
    apelido: string;
    opcaoVotadaId?: string | null;
    presenca?: PresencaParticipante | null;
    preferencia?: string | null;
  }>;
  meuParticipante?: {
    id: string;
    apelido: string;
    opcaoVotadaId?: string | null;
    presenca?: PresencaParticipante | null;
    preferencia?: string | null;
  } | null;
}

export interface CriarGrupoDTO {
  titulo: string;
  pedidoId?: string;
  chamadoId?: string;
  opcoes?: string[];
  prazoVotacaoMin: number;
  empresa?: boolean;
  nomeEmpresa?: string;
  limitePorPessoa?: number | string;
}

export interface AtualizarDivisaoDTO {
  manual: boolean;
  itens: ItemDivisaoManual[];
}

export interface DadosItemReembolso {
  nome: string;
  quantidade: number;
  precoUnitario: string;
  subtotal: string;
}

export interface ResumoReembolso {
  nomeEmpresa: string;
  limitePorPessoa: string | null;
  data: string;
  local: string;
  fornecedor: {
    nomeComercial: string;
    cnpj: string | null;
  };
  itens: DadosItemReembolso[];
  totalPedido: string;
  totalConfirmados: number;
  participantesConfirmados: string[];
  valorReembolsavel: string;
  valorExcedente: string;
  excedentePorPessoa: string;
}

export interface ItemCalculadoQuantidades {
  item: string;
  quantidade: number;
  unidade: string;
  detalhe: string;
}

export interface AvaliacaoItemDTO {
  alvoId: string;
  tipo: 'SERVICO' | 'PACOTE' | 'ITEM_AGORA';
  nota: number;
  comentario?: string;
}

export interface AvaliacaoItemPublico {
  id: string;
  nota: number;
  comentario: string | null;
  resposta: string | null;
  respondidaEm: string | null;
  autorNome: string;
  criadoEm: string;
}

export interface AgregadoAvaliacaoItem {
  notaMedia: number;
  totalAvaliacoes: number;
  maisPedido?: boolean;
  favoritoGalera?: boolean;
  comentariosRecentes?: AvaliacaoItemPublico[];
}
