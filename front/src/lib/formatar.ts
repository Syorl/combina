const FUSO = 'America/Sao_Paulo';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ehUuid = (valor: string): boolean => UUID.test(valor);

/** Formata em BRL a string decimal da API ("4500.50"); o Intl lê a string sem passar por float. */
export function formatarBRL(valor: string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor as unknown as number);
}

/**
 * Aceita "1.234,56", "1234,56" ou "1234.56" e devolve o decimal canônico ("1234.56"),
 * ou null se inválido (mais de 2 casas, negativo, texto).
 */
export function lerValorBRL(entrada: string): string | null {
  const texto = entrada.trim().replace(/^R\$\s*/, '');
  let normal: string;
  if (/^\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(texto)) normal = texto.replace(/\./g, '').replace(',', '.');
  else if (/^\d+(,\d{1,2})?$/.test(texto)) normal = texto.replace(',', '.');
  else if (/^\d+(\.\d{1,2})?$/.test(texto)) normal = texto;
  else return null;
  return normal;
}

export function formatarData(iso: string, comHora = true): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO,
    dateStyle: 'short',
    ...(comHora ? { timeStyle: 'short' } : {}),
  }).format(new Date(iso));
}

/** ISO → valor de `<input type="datetime-local">` no fuso de Brasília. */
export function paraInputDataHora(iso: string): string {
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone: FUSO,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
  return partes.replace(' ', 'T');
}

/** `datetime-local` (sem fuso) → ISO assumindo Brasília (UTC-03:00, sem horário de verão desde 2019). */
export function deInputDataHora(valor: string): string {
  return `${valor}:00-03:00`;
}

/** `date` → fim do dia em Brasília. */
export function fimDoDia(dataAAAAMMDD: string): string {
  return `${dataAAAAMMDD}T23:59:59-03:00`;
}

export function paraInputData(iso: string): string {
  return paraInputDataHora(iso).slice(0, 10);
}

export const ROTULOS_ETAPA_DIA_D = {
  A_CAMINHO: 'A caminho',
  CHEGOU: 'Chegou',
  MONTANDO: 'Montando',
  PRONTO: 'Pronto',
  FINALIZADO: 'Finalizado',
} as const;

/**
 * Retorna true se a data atual estiver na janela do Dia D do evento:
 * a partir das 18h da véspera até as 12h do dia seguinte (fuso de Brasília).
 */
export function estaNoPeriodoDiaD(dataIso?: string | Date | null, agora: Date = new Date()): boolean {
  if (!dataIso) return false;
  const dataEvento = typeof dataIso === 'string' ? new Date(dataIso) : dataIso;
  if (isNaN(dataEvento.getTime())) return false;

  const dataFormatada = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dataEvento);

  const [ano, mes, dia] = dataFormatada.split('-').map(Number);
  const meiaNoiteSpUtcMs = Date.UTC(ano, mes - 1, dia, 3, 0, 0);

  const inicioMs = meiaNoiteSpUtcMs - 6 * 60 * 60 * 1000; // Véspera 18:00 SP
  const fimMs = meiaNoiteSpUtcMs + 36 * 60 * 60 * 1000;   // Dia seguinte 12:00 SP

  const agoraMs = agora.getTime();
  return agoraMs >= inicioMs && agoraMs <= fimMs;
}

export const CATEGORIAS = {
  BUFFET: 'Buffet',
  BEBIDAS: 'Bebidas',
  DECORACAO: 'Decoração',
  FOTOGRAFIA: 'Fotografia',
  VIDEO: 'Vídeo',
  MUSICA: 'Música',
  ESPACO: 'Espaço',
  CERIMONIAL: 'Cerimonial',
  OUTROS: 'Outros',
} as const;

export const STATUS_SOLICITACAO = {
  PENDENTE: 'Aguardando proposta',
  RESPONDIDA: 'Proposta recebida',
  RECUSADA: 'Recusada',
  CANCELADA: 'Cancelada',
  CONTRATADA: 'Contratada',
} as const;

export const STATUS_PROPOSTA = {
  ENVIADA: 'Em aberto',
  ACEITA: 'Aceita',
  RECUSADA: 'Recusada',
  SUBSTITUIDA: 'Substituída',
} as const;

export const STATUS_APROVACAO = {
  PENDENTE: 'Pendente de aprovação',
  APROVADO: 'Aprovado',
  REJEITADO: 'Rejeitado',
  SUSPENSO: 'Suspenso',
} as const;

/** Metade de um decimal ("4500.50" → "2250.25"), arredondando meio centavo para cima, sem float. */
export function metadeDecimal(valor: string): string {
  const [inteiro, frac = ''] = valor.split('.');
  const centavos = BigInt(inteiro) * 100n + BigInt(frac.padEnd(2, '0').slice(0, 2));
  const metade = (centavos + 1n) / 2n;
  const texto = metade.toString().padStart(3, '0');
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`;
}

export const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

/** Só aceita caminho relativo do próprio site (proteção contra redirect aberto). */
export function ehCaminhoRelativoSeguro(link: string): boolean {
  const barraInvertida = String.fromCharCode(92);
  const temControle = [...link].some((c) => c.charCodeAt(0) < 32);
  return link.startsWith('/') && !link.startsWith('//') && !link.includes(barraInvertida) && !temControle;
}

export const STATUS_TAREFA = {
  PENDENTE: 'Pendente',
  EM_ANDAMENTO: 'Em andamento',
  CONCLUIDA: 'Concluída',
} as const;

/** `true` se o decimal da API ("-100.00") é negativo. */
export const ehNegativo = (valor: string | null | undefined): boolean => Boolean(valor && valor.startsWith('-'));

/** Mostra "1234.50" como "1234,50" para campos de edição. */
export const paraCampoBRL = (valor: string | null | undefined): string => (valor ? valor.replace('.', ',') : '');

/** Data pura (coluna `date` da API, meia-noite UTC): mostra o dia como foi lançado, sem deslocar pelo fuso. */
export function formatarDiaUTC(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', dateStyle: 'short' }).format(new Date(iso));
}

export const MOTIVOS_DENUNCIA = {
  SPAM: 'Spam ou propaganda',
  CONTEUDO_OFENSIVO: 'Conteúdo ofensivo',
  FRAUDE: 'Fraude ou golpe',
  INFORMACAO_FALSA: 'Informação falsa',
  OUTRO: 'Outro motivo',
} as const;

export const ALVOS_DENUNCIA = {
  PERFIL_FORNECEDOR: 'Perfil de fornecedor',
  AVALIACAO: 'Avaliação',
  MENSAGEM: 'Mensagem de chat',
} as const;

export const STATUS_DENUNCIA = {
  ABERTA: 'Em análise',
  PROCEDENTE: 'Procedente',
  ARQUIVADA: 'Arquivada',
} as const;

export const ACOES_AUDITORIA = [
  'LOGIN_OK', 'LOGIN_FALHA', 'CADASTRO', 'RECUPERACAO_SOLICITADA', 'RECUPERACAO_CONCLUIDA', 'SENHA_ALTERADA',
  'ADMIN_FORNECEDOR_APROVADO', 'ADMIN_FORNECEDOR_REJEITADO', 'ADMIN_FORNECEDOR_SUSPENSO',
  'ADMIN_FORNECEDOR_VERIFICADO', 'ADMIN_VERIFICACAO_DECIDIDA', 'ADMIN_OCORRENCIA_DECIDIDA',
  'ADMIN_USUARIO_BLOQUEADO', 'ADMIN_USUARIO_DESBLOQUEADO', 'ADMIN_DENUNCIA_DECIDIDA', 'ADMIN_MODERACAO_RESTAURADA',
  'PROPOSTA_ACEITA', 'CONTRATO_ACEITO', 'CONTRATACAO_CANCELADA', 'EVENTO_CANCELADO',
  'EQUIPE_CONVITE', 'EQUIPE_ACEITE', 'EQUIPE_RECUSA', 'EQUIPE_REMOCAO', 'EQUIPE_SAIDA',
] as const;

/** Formata CNPJ de 14 dígitos como 00.000.000/0000-00. */
export function formatarCnpj(valor: string | null | undefined): string {
  if (!valor) return '—';
  const digitos = valor.replace(/\D/g, '');
  if (digitos.length !== 14) return valor;
  return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12, 14)}`;
}

/** Valor em centavos (BigInt) de uma string decimal da API; evita float em qualquer conta. */
const emCentavos = (valor: string): bigint => {
  const negativo = valor.startsWith('-');
  const [inteiro, frac = ''] = valor.replace('-', '').split('.');
  const c = BigInt(inteiro || '0') * 100n + BigInt(frac.padEnd(2, '0').slice(0, 2));
  return negativo ? -c : c;
};
const deCentavos = (c: bigint): string => {
  const t = (c < 0n ? -c : c).toString().padStart(3, '0');
  return (c < 0n ? '-' : '') + t.slice(0, -2) + '.' + t.slice(-2);
};

/** Sinal e saldo de uma proposta (mesma regra da API: sinal arredondado meio centavo para cima). Só prévia: vale o que a API calcular. */
export function calcularSinal(valor: string, percentual: number): { sinal: string; saldo: string } {
  const total = emCentavos(valor);
  const sinal = (total * BigInt(percentual) + 50n) / 100n;
  return { sinal: deCentavos(sinal), saldo: deCentavos(total - sinal) };
}

export const somarDecimais = (...valores: Array<string | null | undefined>): string =>
  deCentavos(valores.reduce<bigint>((acc, v) => acc + (v ? emCentavos(v) : 0n), 0n));

export const STATUS_CONTRATACAO = {
  PRE_RESERVADA: 'Pré-reservada',
  ATIVA: 'Ativa',
  CANCELADA: 'Cancelada',
  EXPIRADA: 'Expirada',
} as const;

export const FORMAS_PAGAMENTO = { PIX: 'Pix', CARTAO: 'Cartão' } as const;

/** Mês atual (AAAA-MM) no fuso de São Paulo. */
export function mesAtual(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
}

export const TIPOS_OCORRENCIA = {
  ATRASO: 'Atraso',
  NAO_COMPARECEU: 'Não compareceu',
  SERVICO_INCOMPLETO: 'Serviço incompleto',
  QUALIDADE_DIVERGENTE: 'Qualidade diferente do combinado',
  COBRANCA_INDEVIDA: 'Cobrança indevida',
  OUTRO: 'Outro',
} as const;

export const STATUS_OCORRENCIA = { ABERTA: 'Aberta', EM_ANALISE: 'Em análise', RESOLVIDA: 'Resolvida' } as const;

export const DECISOES_OCORRENCIA = {
  LIBERAR_FORNECEDOR: 'Liberar o valor ao fornecedor',
  REEMBOLSO_INTEGRAL: 'Reembolsar o organizador (integral)',
  ACORDO_PARCIAL: 'Acordo parcial (reembolso de uma parte)',
} as const;

export const SITUACAO_MUDANCA_DATA = {
  PENDENTE: 'Aguardando resposta',
  DISPONIVEL: 'Disponível, sem custo',
  DISPONIVEL_COM_CUSTO: 'Disponível, com custo extra',
  INDISPONIVEL: 'Indisponível',
} as const;

export const TIPOS_FILA = {
  DENUNCIA: 'Denúncia',
  OCORRENCIA: 'Ocorrência',
  VERIFICACAO: 'Selo Verificado',
  FORNECEDOR_PENDENTE: 'Fornecedor pendente',
} as const;

export const PRIORIDADES = { ALTA: 'Alta', MEDIA: 'Média', BAIXA: 'Baixa' } as const;

export const TIPOS_EVENTO = ['Casamento', 'Aniversário', 'Formatura', 'Corporativo', 'Batizado', 'Chá de bebê', 'Outro'] as const;

export const STATUS_PAGAMENTO_ROTULO = { PAGO: 'Pago', EM_CUSTODIA: 'Em custódia', REPASSADO: 'Repassado', REEMBOLSADO: 'Reembolsado' } as const;

/** Minutos como "2 h 30 min" ou "45 min". */
export function formatarMinutos(m: number): string {
  if (m < 60) return `${Math.round(m)} min`;
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** Distância para o cartão: "Na sua cidade" (0 km, mesma cidade), "No seu bairro" (menos de 1 km) ou "a 4,2 km". */
export function rotuloDistancia(km: number): string {
  if (km <= 0) return 'Na sua cidade';
  if (km < 1) return 'No seu bairro';
  return `a ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
}
