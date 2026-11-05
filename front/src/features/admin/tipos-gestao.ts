/** Contratos das APIs do admin (f7-23): fichas 360, qualidade, configurações, comunicados, catálogo, LGPD e saúde. */
export interface MetaPagina {
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}

export interface RespostaMeta<T> {
  dados: T[];
  meta: MetaPagina;
}

export interface SessaoFicha {
  id: string;
  dispositivo: string | null;
  ipMascarado: string | null;
  criadoEm: string;
  ultimaAtividadeEm: string;
}

export interface RegistroFicha {
  id: string;
  acao: string;
  alvoTipo: string | null;
  criadoEm: string;
}

export interface ContratacaoFicha {
  id: string;
  valor: string | number;
  status: string;
  criadoEm: string;
  evento: { id: string; nome: string; data: string };
  perfilFornecedor?: { id: string; nomeComercial: string };
}

export interface AvaliacaoFicha {
  id: string;
  nota: number;
  comentario: string | null;
  revelada: boolean;
  criadoEm: string;
}

export interface DenunciaFicha {
  id: string;
  alvo: string;
  motivo: string;
  status: string;
  criadoEm: string;
}

export interface OcorrenciaFicha {
  id: string;
  protocolo: string;
  tipo: string;
  status: string;
  criadoEm: string;
}

export interface FichaUsuario {
  usuario: {
    id: string;
    nome: string;
    email: string;
    perfil: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN';
    telefone: string | null;
    bio: string | null;
    fotoUrl: string | null;
    bloqueadoEm: string | null;
    motivoBloqueio: string | null;
    criadoEm: string;
    aceiteTermosVersao: string | null;
    aceiteTermosEm: string | null;
    perfilFornecedor: { id: string; nomeComercial: string } | null;
  };
  eventos: Array<{ id: string; nome: string; data: string; status: string; cidade: string; uf: string }>;
  contratacoes: ContratacaoFicha[];
  avaliacoesDadas: AvaliacaoFicha[];
  avaliacoesRecebidas: AvaliacaoFicha[];
  denuncias: { feitas: DenunciaFicha[]; recebidas: DenunciaFicha[] };
  ocorrencias: OcorrenciaFicha[];
  sessoesAtivas: SessaoFicha[];
  auditoriaRecente: RegistroFicha[];
}

export interface FichaFornecedor {
  fornecedor: {
    id: string;
    usuarioId: string;
    nomeComercial: string;
    cidade: string;
    uf: string;
    statusAprovacao: string;
    motivoStatus: string | null;
    usuario: { id: string; nome: string; email: string; telefone: string | null; bloqueadoEm: string | null; motivoBloqueio: string | null };
    verificacao: { status: string; analisadoEm: string | null; motivoRejeicao: string | null } | null;
  };
  servicos: Array<{ id: string; categoria: string; titulo: string; precoBase: string | number | null; ativo: boolean }>;
  metricas: { totalContratacoes: number; contratacoesAtivas: number; totalAvaliacoes: number; notaMedia: number | null; totalOcorrencias: number; totalDenuncias: number };
  contratacoes: ContratacaoFicha[];
  avaliacoesRecebidas: AvaliacaoFicha[];
  denuncias: DenunciaFicha[];
  ocorrencias: OcorrenciaFicha[];
  sessoesAtivas: SessaoFicha[];
  auditoriaRecente: RegistroFicha[];
}

export type AlertaQualidade = 'NOTA_BAIXA' | 'CANCELAMENTOS_ALTOS' | 'TAXA_RESPOSTA_BAIXA' | 'INATIVO' | 'OCORRENCIAS';

export const ALERTAS_QUALIDADE: Record<AlertaQualidade, string> = {
  NOTA_BAIXA: 'Nota baixa (abaixo de 3,5)',
  CANCELAMENTOS_ALTOS: 'Cancelamentos altos (2 ou mais)',
  TAXA_RESPOSTA_BAIXA: 'Responde pouco (menos de 50%)',
  INATIVO: 'Inativo há 30 dias ou mais',
  OCORRENCIAS: 'Ocorrências (2 ou mais)',
};

export const ORDENS_QUALIDADE = {
  alertas: 'Mais alertas',
  pior_nota: 'Pior nota',
  melhor_nota: 'Melhor nota',
  mais_cancelamentos: 'Mais cancelamentos',
  mais_ocorrencias: 'Mais ocorrências',
  mais_inativo: 'Mais tempo parado',
  menor_taxa_resposta: 'Menor taxa de resposta',
} as const;

export interface FornecedorQualidade {
  id: string;
  perfilId: string;
  usuarioId: string;
  nomeComercial: string;
  cidade: string;
  uf: string;
  statusAprovacao: string;
  notaMedia: number | null;
  totalAvaliacoes: number;
  pedidosRecebidos: number;
  pedidosRespondidos: number;
  taxaResposta: number;
  tempoMedioRespostaMinutos: number;
  contratacoesAtivas: number;
  cancelamentos: number;
  ocorrencias: number;
  diasInativo: number;
  alertas: AlertaQualidade[];
}

export interface Configuracoes {
  percentualSinalPadrao: number;
  prazoPreReservaHoras: number;
  diasVencimentoSaldo: number;
  diasLiberacaoRepasse: number;
  diasJanelaOcorrencia: number;
  valorCreditoIndicacao: number;
  limiteModoApresentacao: number;
}

export type ChaveConfiguracao = keyof Configuracoes;

export interface CampoConfiguracao {
  chave: ChaveConfiguracao;
  rotulo: string;
  unidade: string;
  min: number;
  max: number;
  padrao: number;
  decimal?: boolean;
  ajuda: string;
}

/** Faixas aceitas pela API: a validação do front espelha estas. */
export const CAMPOS_CONFIGURACAO: CampoConfiguracao[] = [
  { chave: 'percentualSinalPadrao', rotulo: 'Sinal padrão', unidade: '%', min: 30, max: 50, padrao: 40, ajuda: 'Parte do valor paga na contratação, nas novas propostas.' },
  { chave: 'prazoPreReservaHoras', rotulo: 'Prazo da pré-reserva', unidade: 'horas', min: 12, max: 168, padrao: 48, ajuda: 'Tempo para pagar o sinal antes de a data voltar a ficar livre.' },
  { chave: 'diasVencimentoSaldo', rotulo: 'Vencimento do saldo', unidade: 'dias antes do evento', min: 1, max: 30, padrao: 7, ajuda: 'Quando o restante precisa estar pago.' },
  { chave: 'diasLiberacaoRepasse', rotulo: 'Liberação do repasse', unidade: 'dias úteis após o evento', min: 1, max: 10, padrao: 2, ajuda: 'Quanto tempo o valor fica em custódia depois do evento.' },
  { chave: 'diasJanelaOcorrencia', rotulo: 'Janela para ocorrências', unidade: 'dias após o evento', min: 1, max: 15, padrao: 3, ajuda: 'Prazo para o organizador abrir uma ocorrência.' },
  { chave: 'valorCreditoIndicacao', rotulo: 'Crédito por indicação', unidade: 'R$', min: 10, max: 500, padrao: 50, decimal: true, ajuda: 'Valor que cada indicação concluída gera.' },
  { chave: 'limiteModoApresentacao', rotulo: 'Limite do modo apresentação', unidade: 'requisições por minuto', min: 100, max: 5000, padrao: 2000, ajuda: 'Teto de requisições por minuto quando o modo apresentação está ligado.' },
];

export type PublicoComunicado = Comunicado['publico'];

export interface Comunicado {
  id: string;
  publico: 'TODOS' | 'FORNECEDORES' | 'ORGANIZADORES';
  titulo: string;
  texto: string;
  link: string | null;
  agendadoPara: string | null;
  enviadoEm: string | null;
  canceladoEm: string | null;
  criadoEm: string;
}

export const PUBLICOS_COMUNICADO: Record<PublicoComunicado, string> = {
  TODOS: 'Todos os usuários',
  FORNECEDORES: 'Só fornecedores',
  ORGANIZADORES: 'Só organizadores',
};

export interface CategoriaCatalogo {
  categoria: string;
  ativa: boolean;
  ordem: number;
  icone: string | null;
  nomeExibicao: string | null;
}

export interface DestaqueHome {
  id: string;
  perfilFornecedorId: string;
  ordem: number;
  ativo: boolean;
  validoAte: string | null;
  perfilFornecedor: { id: string; nomeComercial: string; cidade: string; uf: string; statusAprovacao: string };
}

export interface PedidoLgpd {
  id: string;
  usuario: { id: string; nome: string; email: string; perfil: string };
  tipo: 'EXPORTACAO' | 'EXCLUSAO';
  status: 'PENDENTE' | 'CONCLUIDO' | 'CANCELADO';
  prazoAtendimento: string;
  diasRestantes: number;
  concluidoEm: string | null;
  criadoEm: string;
}

export type StatusSaude = 'OPERACIONAL' | 'DEGRADADO' | 'DESLIGADO' | 'ERRO';

export interface Saude {
  timestamp: string;
  statusGeral: 'OPERACIONAL' | 'DEGRADADO' | 'ERRO';
  banco: { status: StatusSaude; latenciaMs: number };
  email: { status: StatusSaude; modo: string };
  push: { status: StatusSaude; configurado: boolean };
  geocodificacao: { status: StatusSaude };
  rotinas: Array<{ nomeRotina: string; iniciadoEm: string; duracaoMs: number; status: 'SUCESSO' | 'FALHA'; erro?: string | null }>;
  ultimosErros: Array<{ id: string; metodo: string; rota: string; status: number; mensagem: string; hora: string }>;
}
