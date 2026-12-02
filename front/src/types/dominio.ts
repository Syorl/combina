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
  bairro?: string | null;
  uf: string;
  endereco: string | null;
  municipioId: number;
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
  notaMedia?: number | null;
  totalAvaliacoes?: number;
  maisPedido?: boolean;
  favoritoGalera?: boolean;
  comentariosRecentes?: Array<{
    id: string;
    nota: number;
    comentario: string;
    autorNome: string;
    criadoEm: string;
  }>;
}

export interface FornecedorPublico {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  bairro: string | null;
  raioAtendimentoKm: number;
  municipioId: number;
  /** Centro do município (nunca o endereço do fornecedor). */
  latitude: number;
  longitude: number;
  /** Só vem quando a busca é por cidade; `null` caso contrário. */
  distanciaKm: number | null;
  cancelamentosPeloFornecedor: number;
  notaMedia: number | null;
  totalAvaliacoes: number;
  servicos: Servico[];
  /** Só as fotos com descrição (a API já filtra). */
  fotos?: FotoPublica[];
  /** Selo Verificado (CNPJ e documentos conferidos pela equipe). */
  verificado?: boolean;
  /** Selo "Responde rápido": mediana da primeira resposta abaixo de 2 h nos últimos 30 dias (calculado pela API). */
  respondeRapido?: boolean;
  /** Menor preço "a partir de" entre os pacotes ativos (a busca logada já traz). */
  precoAPartirDe?: number | null;
  /** Logo (quadrada) e capa (1920×640) próprias da loja; sem elas, vale a ilustração da categoria. */
  logoUrl?: string | null;
  capaUrl?: string | null;
  /** O organizador logado já favoritou este fornecedor. */
  favorito?: boolean;
}

export interface PerfilFornecedor {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  telefone: string | null;
  municipioId: number;
  bairro: string | { id?: string; nome: string } | null;
  raioAtendimentoKm: number;
  statusAprovacao: StatusAprovacao;
  motivoStatus: string | null;
  verificado?: boolean;
  logoUrl?: string | null;
  capaUrl?: string | null;
  /** Reputação (f11-01): opcional até a API devolver. */
  notaMedia?: number | null;
  totalAvaliacoes?: number | null;
}

export interface Proposta {
  id: string;
  solicitacaoId: string;
  valor: Decimal;
  percentualSinal: number;
  valorSinal: Decimal;
  saldoRestante: Decimal;
  descricao: string;
  validaAte: string;
  status: StatusProposta;
  /** Desconto do Combina Combo (f9-14), copiado pelo servidor quando a solicitação veio de um combo. */
  descontoComboPercentual?: number | null;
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
  /** f9-14: moodboard do evento anexado e combo de origem. */
  moodboardAnexado?: boolean;
  comboId?: string | null;
  combo?: { id: string; nome: string; descontoPercentual: number } | null;
  criadoEm: string;
  evento: {
    id: string;
    nome: string;
    data: string;
    cidade: string;
    uf: string;
    convidadosEstimados?: number | null;
    organizador?: {
      nome: string;
      notaMedia?: number | null;
      totalAvaliacoes?: number;
      novoNoCombina?: boolean;
    };
  };
  /** Presente na visão do organizador. */
  perfilFornecedor?: {
    id: string;
    nomeComercial: string;
    cidade: string;
    uf: string;
    notaMedia?: number | null;
    totalAvaliacoes?: number;
    novoNoCombina?: boolean;
  };
  servico: Servico | null;
  propostas: Proposta[];
}

export interface Pagamento {
  id: string;
  tipo: 'PAGAMENTO' | 'SINAL' | 'SALDO' | 'REEMBOLSO';
  valor: Decimal;
  status: 'PAGO' | 'EM_CUSTODIA' | 'REPASSADO' | 'REEMBOLSADO';
  modo: string;
  forma: 'PIX' | 'CARTAO' | null;
  recibo: string | null;
  repassadoEm: string | null;
  criadoEm: string;
}

export type StatusContratacao = 'PRE_RESERVADA' | 'ATIVA' | 'CANCELADA' | 'EXPIRADA';

export interface Contratacao {
  id: string;
  eventoId: string;
  valor: Decimal;
  percentualSinal: number;
  valorSinal: Decimal;
  saldoRestante: Decimal;
  status: StatusContratacao;
  preReservaExpiraEm: string | null;
  sinalPagoEm: string | null;
  saldoPagoEm: string | null;
  saldoVenceEm: string | null;
  reciboSinal: string | null;
  reciboSaldo: string | null;
  creditoUsado: Decimal;
  repassadoEm: string | null;
  criadoEm: string;
  canceladoPor: 'ORGANIZADOR' | 'FORNECEDOR' | null;
  motivoCancelamento: string | null;
  canceladaEm: string | null;
  etapaDiaD?: EtapaDiaD | null;
  avaliacoes: Avaliacao[];
  evento: {
    id: string;
    nome: string;
    data: string;
    cidade: string;
    uf: string;
    endereco: string | null;
    organizador: {
      nome: string;
      notaMedia?: number | null;
      totalAvaliacoes?: number;
      novoNoCombina?: boolean;
    };
  };
  perfilFornecedor: {
    id: string;
    nomeComercial: string;
    logoUrl?: string | null;
    cidade: string;
    uf: string;
    telefone: string | null;
    notaMedia?: number | null;
    totalAvaliacoes?: number;
    novoNoCombina?: boolean;
  };
  proposta: { id: string; solicitacaoId: string; descricao: string; validaAte: string };
  pagamentos: Pagamento[];
}

/** Contrato da contratação (f7-04): termos canônicos, hash SHA-256 e o aceite eletrônico de cada parte. */
export interface ContratoDigital {
  id: string;
  contratacaoId: string;
  numero: string;
  hashSha256: string;
  termos: string;
  aceiteOrganizadorEm: string | null;
  aceiteFornecedorEm: string | null;
  criadoEm: string;
  /** A parte que está vendo já aceitou. */
  meuAceite: boolean;
}

export interface Avaliacao {
  id: string;
  autor: 'ORGANIZADOR' | 'FORNECEDOR';
  /** Média dos 5 critérios (decimal da API, pode vir como string). */
  nota: number | string;
  etiquetas?: string[];
  comentario: string | null;
  /** `false` = só o autor vê (double-blind) até a outra parte avaliar ou até `ocultaAte`. */
  revelada: boolean;
  ocultaAte: string | null;
  resposta: string | null;
  respondidaEm: string | null;
  criadoEm: string;
}

export interface EtiquetaReputacao {
  codigo: string;
  rotulo: string;
  total: number;
}

export interface ReputacaoUsuario {
  media: number | null;
  total: number;
  novoNoCombina: boolean;
  etiquetasTop: EtiquetaReputacao[];
  membroDesde: string;
  papel?: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN';
  distribuicao?: {
    estrela5: number;
    estrela4: number;
    estrela3: number;
    estrela2: number;
    estrela1: number;
  };
  totalContratacoes?: number;
  totalAgora?: number;
}

export interface AvaliacaoDoFornecedor {
  id: string;
  nota: number | string;
  qualidade: number | null;
  pontualidade: number | null;
  comunicacao: number | null;
  cumpriuProposta: number | null;
  custoBeneficio: number | null;
  comentario: string | null;
  resposta: string | null;
  respondidaEm: string | null;
  criadoEm: string;
  organizador: { primeiroNome: string; fotoUrl?: string | null };
}

export const CRITERIOS = ['qualidade', 'pontualidade', 'comunicacao', 'cumpriuProposta', 'custoBeneficio'] as const;
export type Criterio = (typeof CRITERIOS)[number];

export interface IndicadoresAvaliacoes {
  notaMedia: number | null;
  totalAvaliacoes: number;
  percentualRecomendacao: number | null;
  mediasPorCriterio: Record<Criterio, number | null>;
  distribuicaoNotas: { estrela5: number; estrela4: number; estrela3: number; estrela2: number; estrela1: number };
  seloExcelencia: boolean;
}

export interface RespostaAvaliacoes extends Pagina<AvaliacaoDoFornecedor> {
  indicadores: IndicadoresAvaliacoes;
}

export interface ItemFavorito {
  id: string;
  eventoId: string | null;
  criadoEm: string;
  fornecedor: {
    id: string;
    nomeComercial: string;
    descricao: string;
    cidade: string;
    uf: string;
    bairro: string | null;
    disponivelHoje: boolean;
    fotoUrl: string | null;
    notaMedia: number | null;
    totalAvaliacoes: number;
    categoria: Categoria | null;
    precoMinimo: number | null;
  };
  evento?: { id: string; nome: string } | null;
}

export interface PropostaComparada {
  id: string;
  solicitacaoId: string;
  valorTotal: number;
  percentualSinal: number;
  valorSinal: number;
  saldoRestante: number;
  dataVencimentoSaldo: string | null;
  validaAte: string;
  descricao: string;
  itensInclusos: string[];
  itensNaoInclusos: string[];
  fornecedor: {
    id: string;
    nomeComercial: string;
    fotoUrl: string | null;
    cidade: string;
    uf: string;
    categoria: string | null;
    notaMedia: number | null;
    totalAvaliacoes: number;
    cancelamentos90Dias: number;
    disponibilidadeNaData: string;
  };
  politicaCancelamento: string;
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

export interface AnexoMensagemChat {
  id: string;
  tipo: 'IMAGEM' | 'PDF';
  nome: string;
  tamanho: number;
  largura?: number;
  altura?: number;
}

export interface MensagemChat {
  id: string;
  solicitacaoId: string;
  autor: 'ORGANIZADOR' | 'FORNECEDOR';
  /** `null` quando a moderação ocultou a mensagem ou quando a mensagem contém apenas anexos. */
  texto: string | null;
  anexos?: AnexoMensagemChat[];
  ocultada?: boolean;
  criadoEm: string;
  lidaEm: string | null;
}

export interface PaginaMensagens {
  dados: MensagemChat[];
  proximoCursor: string | null;
  podeEscrever: boolean;
  /** Nome e foto de quem conversa, para os avatares (fornecedor: logo da loja ou foto da conta). */
  participantes?: Record<'ORGANIZADOR' | 'FORNECEDOR', { nome: string; fotoUrl: string | null }>;
  /** Se quem pede silenciou os avisos desta conversa (f6-19); ausente em API antiga. */
  silenciada?: boolean;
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
  /** Lista de convidados (f9-01). */
  convidados?: { estimados: number | null; confirmados: number; pessoasConfirmadas: number };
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
  fotoUrl?: string | null;
  status: 'CONVIDADO' | 'ATIVO';
  email?: string;
}

export interface EquipeEvento {
  dono: { usuarioId: string; nome: string; fotoUrl?: string | null };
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

export type AlvoDenuncia = 'PERFIL_FORNECEDOR' | 'AVALIACAO' | 'MENSAGEM';
export type MotivoDenuncia = 'SPAM' | 'CONTEUDO_OFENSIVO' | 'FRAUDE' | 'INFORMACAO_FALSA' | 'OUTRO';
export type StatusDenuncia = 'ABERTA' | 'PROCEDENTE' | 'ARQUIVADA';

export interface MinhaDenuncia {
  id: string;
  alvo: AlvoDenuncia;
  motivo: MotivoDenuncia;
  descricao: string | null;
  status: StatusDenuncia;
  decisao: string | null;
  decididaEm: string | null;
  criadoEm: string;
}

export interface DenunciaAdmin {
  id: string;
  denuncianteId?: string;
  denunciante?: { id: string; nome?: string; email?: string } | null;
  alvo: AlvoDenuncia;
  alvoId: string;
  motivo: MotivoDenuncia;
  descricao: string | null;
  status: StatusDenuncia;
  decisao: string | null;
  decididaPorId?: string | null;
  decididaEm: string | null;
  criadoEm: string;
  resumoAlvo: Record<string, string | number | boolean | null> | null;
  totalDenunciasAbertasDoAlvo: number;
}

export interface ResumoAdmin {
  usuariosPorPerfil: Record<string, number>;
  fornecedoresPorStatus: Record<string, number>;
  eventosAtivos: number;
  contratacoesAtivas: number;
  denunciasAbertas: number;
}

export interface UsuarioAdmin {
  id: string;
  nome: string;
  email: string;
  fotoUrl?: string | null;
  perfil: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN';
  criadoEm: string;
  bloqueadoEm: string | null;
  motivoBloqueio: string | null;
}

export interface RegistroAuditoria {
  id: string;
  acao: string;
  atorId: string | null;
  atorNome: string | null;
  alvoTipo: string | null;
  alvoId: string | null;
  ip: string | null;
  detalhes: Record<string, string | number | boolean | null> | null;
  criadoEm: string;
}

export interface FotoPublica {
  id: string;
  url: string;
  urlMiniatura: string;
  largura: number;
  altura: number;
  descricaoAlt: string;
  tipoEvento: string | null;
}

export interface FotoDoDono {
  id: string;
  url: string;
  urlMiniatura: string;
  largura: number;
  altura: number;
  descricaoAlt: string | null;
  tipoEvento: string | null;
  ordem: number;
  publicada: boolean;
}

export type StatusDiaAgenda = 'LIVRE' | 'PRE_RESERVADO' | 'CONTRATADO' | 'BLOQUEADO_MANUAL';

export interface DiaAgenda {
  data: string;
  status: StatusDiaAgenda;
  ocupacao: number;
  capacidade: number;
  bloqueadoManual: boolean;
  motivoBloqueio?: string | null;
}

export interface BloqueioAgenda {
  id: string;
  dataInicio: string;
  dataFim: string;
  motivo: string | null;
}

export interface AgendaMes {
  mes: string;
  capacidadePorDia: number;
  disponivelHoje: boolean;
  bloqueios: BloqueioAgenda[];
  contratacoes: Array<{ id: string; eventoId: string; nomeEvento: string; dataEvento: string; status: StatusContratacao; preReservaExpiraEm: string | null }>;
  dias: Record<string, DiaAgenda>;
}

export interface CreditoOrganizador {
  id: string;
  valor: Decimal;
  saldo: Decimal;
  expiraEm: string;
  criadoEm: string;
}

export interface MeusCreditos {
  saldoDisponivel: Decimal;
  creditos: CreditoOrganizador[];
}

export type SituacaoMudancaData = 'PENDENTE' | 'DISPONIVEL' | 'DISPONIVEL_COM_CUSTO' | 'INDISPONIVEL';

export interface RespostaMudancaData {
  id: string;
  contratacaoId: string;
  situacao: SituacaoMudancaData;
  custoAdicional: Decimal;
  observacao: string | null;
  respondidoEm: string | null;
  perfilFornecedor: { id: string; nomeComercial: string };
}

export interface SolicitacaoMudancaData {
  id: string;
  eventoId: string;
  dataAtual: string;
  novaDataProposta: string;
  status: 'PENDENTE' | 'CONFIRMADA' | 'CANCELADA' | 'EXPIRADA';
  prazoRespostaEm: string;
  respostas: RespostaMudancaData[];
}

export type TipoOcorrencia = 'ATRASO' | 'NAO_COMPARECEU' | 'SERVICO_INCOMPLETO' | 'QUALIDADE_DIVERGENTE' | 'COBRANCA_INDEVIDA' | 'OUTRO';
export type StatusOcorrencia = 'ABERTA' | 'EM_ANALISE' | 'RESOLVIDA';
export type DecisaoOcorrencia = 'LIBERAR_FORNECEDOR' | 'REEMBOLSO_INTEGRAL' | 'ACORDO_PARCIAL';


export interface Ocorrencia {
  id: string;
  protocolo: string;
  contratacaoId: string;
  autorId: string;
  papelAutor: 'ORGANIZADOR' | 'FORNECEDOR';
  tipo: TipoOcorrencia;
  descricao: string;
  evidenciasTexto: string | null;
  status: StatusOcorrencia;
  resposta: string | null;
  respostaEm: string | null;
  decisao: DecisaoOcorrencia | null;
  decisaoJustificativa: string | null;
  percentualReembolso: number | null;
  valorReembolso: Decimal | null;
  valorLiberado: Decimal | null;
  decididoEm: string | null;
  criadoEm: string;
  contratacao: Contratacao & { valor: Decimal };
  historico?: Array<{ id: string; titulo: string; descricao: string; criadoEm: string }>;
}

export interface OcorrenciaDaFila extends Omit<Ocorrencia, 'contratacao'> {
  valorCongelado?: Decimal;
  contratacao: { id: string; valor: Decimal; evento: { id: string; nome: string; data: string }; perfilFornecedor: { id: string; nomeComercial: string } };
  autor: { id: string; nome: string; email: string };
}

export interface Substituto {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  categoria: Categoria;
  precoBase: Decimal | null;
  precoOriginal: number;
  diferencaPreco: number;
  distanciaKm: number | null;
  fotos: FotoPublica[];
}

export interface ResumoFinanceiro {
  recebido: Decimal;
  aReceber: Decimal;
  totalContratado: Decimal;
  emPreReserva: Decimal;
  reembolsado: Decimal;
  proximosRepasses: Array<{ contratacaoId: string; eventoId: string; eventoNome: string; valor: Decimal; dataPrevista: string; status: string }>;
}

export interface LinhaExtrato {
  id: string;
  contratacaoId: string;
  eventoNome: string;
  tipo: 'PAGAMENTO' | 'SINAL' | 'SALDO' | 'REEMBOLSO';
  valor: Decimal;
  status: 'PAGO' | 'EM_CUSTODIA' | 'REPASSADO' | 'REEMBOLSADO';
  forma: 'PIX' | 'CARTAO' | null;
  recibo: string | null;
  repassadoEm: string | null;
  criadoEm: string;
}

export interface ExtratoFinanceiro {
  dados: LinhaExtrato[];
  total: number;
  pagina: number;
  limite: number;
  totalPaginas: number;
}

export interface MetricasFornecedor {
  periodoDias: number;
  visualizacoes: number;
  pedidosRecebidos: number;
  taxaResposta: number;
  tempoMedioRespostaMinutos: number;
  conversaoContratacao: number;
  totalContratacoes: number;
  notaMedia: number | null;
  cancelamentosPeloFornecedor: number;
  seloExcelencia: boolean;
}

export interface StatusVerificacaoFornecedor {
  verificado: boolean;
  fotosValidas: number;
  verificacao: { id: string; status: 'PENDENTE' | 'APROVADO' | 'REJEITADO'; cnpj: string; razaoSocial: string; motivoRejeicao: string | null; criadoEm: string } | null;
}

export interface DashboardEvento {
  evento: { id: string; nome: string; tipoEvento: string | null; data: string | null; semData: boolean; status: string; diasRestantes: number | null };
  orcamento: { totalPrevisto: Decimal; pago: Decimal; contratado: Decimal; livre: Decimal };
  servicos: { contratados: number; total: number; progressoPercentual: number };
  tarefasUrgentes: Array<{ id: string; titulo: string; prazo: string | null; status: string }>;
  preReservasAtivas: Array<{ contratacaoId: string; fornecedorId: string; fornecedorNome: string; valorTotal: Decimal; valorSinal: Decimal; expiraEm: string | null; minutosRestantes: number | null }>;
}

export interface ItemFilaAdmin {
  id: string;
  protocolo: string;
  tipo: 'DENUNCIA' | 'OCORRENCIA' | 'VERIFICACAO' | 'FORNECEDOR_PENDENTE';
  prioridade: 'ALTA' | 'MEDIA' | 'BAIXA';
  titulo: string;
  descricao: string | null;
  solicitante: { id: string; nome?: string; email?: string } | null;
  criadoEm: string;
  dados: Record<string, unknown>;
}

export interface EventoRascunho {
  id: string;
  nome: string;
  tipoEvento: string | null;
  descricao: string | null;
  data: string | null;
  semData: boolean;
  horarioInicio: string | null;
  horarioFim: string | null;
  municipioId: number | null;
  cidade: string | null;
  uf: string | null;
  bairro: string | null;
  endereco: string | null;
  convidadosEstimados: number | null;
  orcamentoTotal: Decimal | number | null;
  necessidades: string[] | null;
  etapaAtual: number;
  publicado: boolean;
}

export interface PedidoMudancaData {
  id: string;
  situacao: SituacaoMudancaData;
  custoAdicional: Decimal;
  observacao: string | null;
  respondidoEm: string | null;
  criadoEm: string;
  solicitacaoMudanca: {
    id: string;
    status: 'PENDENTE' | 'CONFIRMADA' | 'CANCELADA' | 'EXPIRADA';
    dataAtual: string;
    novaDataProposta: string;
    prazoRespostaEm: string;
    evento: { id: string; nome: string; data: string; organizador: { id: string; nome: string } };
  };
  contratacao: { id: string; valor: Decimal; status: StatusContratacao };
}

export interface OcorrenciaResumo extends Omit<Ocorrencia, 'contratacao'> {
  valorCongelado: Decimal;
  contratacao: { id: string; evento: { id: string; nome: string; data: string }; perfilFornecedor: { id: string; nomeComercial: string } };
}

/** Ponto da série de `GET /fornecedores/me/metricas` (dia `AAAA-MM-DD` ou mês `AAAA-MM`; só vêm buckets com movimento). */
export interface PontoSerieFornecedor {
  data: string;
  visitas: number;
  pedidos: number;
  propostasAceitas: number;
  faturamento: Decimal;
}

/** `GET /fornecedores/me/metricas?periodo=30d|90d|12m` (ou `?dias=N`). `taxaResposta` em %, tempo em minutos. */
export interface MetricasPainel {
  periodo: string;
  periodoDias: number;
  visitas: number;
  pedidosRecebidos: number;
  taxaResposta: number;
  tempoMedioRespostaMinutos: number;
  propostasAceitas: number;
  faturamento: Decimal;
  notaMedia: number | null;
  series: PontoSerieFornecedor[];
  totalContratacoes: number;
  cancelamentosPeloFornecedor: number;
  conversaoContratacao: number;
  seloExcelencia: boolean;
}

/** Bloqueio de `GET /fornecedores/me/agenda`: os de origem CONTRATACAO só saem cancelando a contratação. */
export interface BloqueioAgendaFornecedor {
  id: string;
  dataInicio: string;
  dataFim: string;
  motivo: string | null;
  origem: 'MANUAL' | 'CONTRATACAO';
  contratacaoId: string | null;
}

/** Pacote do fornecedor (`/fornecedores/me/pacotes`, público em `/fornecedores/:id/pacotes`, só ativos). */
export interface Pacote {
  id: string;
  nome: string;
  descricao: string;
  precoAPartirDe: Decimal;
  convidadosMin: number | null;
  convidadosMax: number | null;
  itensInclusos: string[];
  ativo: boolean;
  ordem: number;
  notaMedia?: number | null;
  totalAvaliacoes?: number;
  maisPedido?: boolean;
  favoritoGalera?: boolean;
  comentariosRecentes?: Array<{
    id: string;
    nota: number;
    comentario: string;
    autorNome: string;
    criadoEm: string;
  }>;
}

/** `GET /fornecedores/:id/disponibilidade?mes=AAAA-MM` (público, sem motivos). */
export interface DisponibilidadeMes {
  mes: string;
  diasLivres: string[];
  diasOcupados: string[];
  dias: Array<{ data: string; disponivel: boolean }>;
}

export interface ItemIndicacao {
  id: string;
  nomeIndicado: string;
  criadoEm: string;
  creditoConcedido: boolean;
  creditoConcedidoEm: string | null;
}

export interface PainelIndicacao {
  codigo: string;
  indicacoes: ItemIndicacao[];
}

export type PeriodoMetricasAdmin = '30d' | '90d' | '12m';

export interface PontoSerieAdmin {
  data: string;
  usuariosNovos: number;
  pedidos: number;
  contratacoes: number;
}

export interface MetricasAdmin {
  periodo: PeriodoMetricasAdmin;
  periodoDias: number;
  usuariosNovos: number;
  fornecedores: {
    ativos: number;
    pendentes: number;
  };
  fornecedoresAtivos: number;
  fornecedoresPendentes: number;
  pedidos: number;
  contratacoes: number;
  valorEmCustodia: Decimal;
  ocorrenciasAbertas: number;
  denunciasPendentes: number;
  topCategorias: Array<{
    categoria: Categoria;
    total: number;
  }>;
  topCidades: Array<{
    cidade: string;
    uf: string;
    total: number;
  }>;
  series: PontoSerieAdmin[];
}

// Combina Agora (f8): tipos em arquivo próprio para não disputar este arquivo entre as tarefas do Agora.
export * from './agora';
export interface RespostaRapida {
  id: string;
  perfilFornecedorId: string;
  titulo: string;
  texto: string;
  textoProcessado?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ModeloProposta {
  id: string;
  perfilFornecedorId: string;
  nome: string;
  itensInclusos: string;
  valorBase: Decimal | number;
  percentualSinal: number;
  validadeDias: number;
  observacoes?: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

// ---- Lista de convidados, RSVP e check-in (f9-01) ---------------------------------------------------------------------

export type RespostaConvidado = 'PENDENTE' | 'CONFIRMADO' | 'TALVEZ' | 'RECUSADO';

export interface Convidado {
  id: string;
  nome: string;
  contato: string | null;
  grupo: string | null;
  acompanhantesPermitidos: number;
  acompanhantes: number;
  restricaoAlimentar: string | null;
  resposta: RespostaConvidado;
  respondidoEm: string | null;
  checkinEm: string | null;
  lembreteEnviadoEm: string | null;
  criadoEm: string;
}

export interface ContadoresConvidados {
  convidados: number;
  confirmados: number;
  pendentes: number;
  talvez: number;
  recusados: number;
  pessoasConfirmadas: number;
  chegaram: number;
}

export interface ListaConvidados {
  evento: {
    id: string;
    nome: string;
    data: string | null;
    horarioInicio: string | null;
    status: 'ATIVO' | 'CANCELADO';
    conviteCodigo: string | null;
    conviteMensagem: string | null;
    diaDoEvento: boolean;
  };
  souDono: boolean;
  contadores: ContadoresConvidados;
  convidados: Convidado[];
}

export interface RestricoesConvidados {
  texto: string;
  total: number;
  buffets: Array<{ solicitacaoId: string; nomeComercial: string }>;
}

/** O que a página pública do convite recebe (sem contatos nem dados de outros convidados). */
export interface ConvitePublico {
  codigo: string;
  nome: string;
  tipoEvento: string | null;
  data: string | null;
  horarioInicio: string | null;
  horarioFim: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  mensagem: string | null;
  cancelado: boolean;
  /** Só para quem confirmou. */
  endereco?: string | null;
}

export interface ConviteDoConvidado extends ConvitePublico {
  convidado: {
    nome: string;
    resposta: RespostaConvidado;
    acompanhantes: number;
    acompanhantesPermitidos: number;
    restricaoAlimentar: string | null;
    checkinEm: string | null;
  };
  podeResponder: boolean;
}

// Moodboard e Combina Combo (f9-14).
export * from './moodboard-combo';
export type EtapaDiaD = 'A_CAMINHO' | 'CHEGOU' | 'MONTANDO' | 'PRONTO' | 'FINALIZADO';

export interface FornecedorDiaD {
  contratacaoId: string;
  perfilFornecedorId: string;
  nomeComercial: string;
  telefone: string | null;
  solicitacaoId: string | null;
  categoria: string;
  tituloServico: string;
  horarioCombinado: string | null;
  etapaAtual: EtapaDiaD | null;
  rotuloEtapa: string;
  atualizadoEm: string | null;
  atualizadoPor: string | null;
  historico: Array<{
    id: string;
    etapa: EtapaDiaD;
    rotuloEtapa: string;
    criadoEm: string;
    autorNome: string;
  }>;
}

export interface PainelDiaDDados {
  evento: {
    id: string;
    nome: string;
    data: string | null;
    horarioInicio: string | null;
    horarioFim: string | null;
    endereco: string | null;
    cidade: string;
    uf: string;
    convidadosEstimados: number | null;
  };
  estaNoDiaD: boolean;
  janelaInicio: string | null;
  janelaFim: string | null;
  proximoMarco: {
    id: string;
    atividade: string;
    horario: string;
    frase: string;
    minutos: number;
  } | null;
  cronograma: Array<{
    id: string;
    atividade: string;
    inicio: string;
    fim: string;
    local: string | null;
    observacao: string | null;
  }>;
  fornecedores: FornecedorDiaD[];
  tarefasDoDia: Array<{
    id: string;
    titulo: string;
    descricao: string | null;
    status: string;
    prazo: string | null;
    responsavelNome: string | null;
  }>;
  convidados: {
    confirmados: number;
    checkin: number;
  };
}
