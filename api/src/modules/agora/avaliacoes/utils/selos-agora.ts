export interface ParametrosRespondeRapido {
  temposAceiteSegundos: number[];
}

export interface ParametrosSuperFornecedor {
  notaMedia: number | null;
  totalAvaliacoes: number;
  totalCancelamentosPeloFornecedor90d: number;
  totalPedidosOuContratacoes90d: number;
}

export interface ParametrosOrganizadorConfiavel {
  notaMedia: number | null;
  totalAvaliacoes: number;
  cancelamentosEmCimaDaHora90d: number;
}

/**
 * Selo RESPONDE_RAPIDO:
 * Mediana de tempo de aceite < 5 min (300 segundos) nos últimos 20 pedidos/chamados,
 * com mínimo de 5 pedidos/chamados respondidos.
 */
export function calcularSeloRespondeRapido(temposAceiteSegundos: number[]): boolean {
  if (!temposAceiteSegundos || temposAceiteSegundos.length < 5) {
    return false;
  }

  // Considera no máximo os últimos 20
  const ultimos = temposAceiteSegundos.slice(-20);
  const ordenados = [...ultimos].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);

  const mediana =
    ordenados.length % 2 !== 0
      ? ordenados[meio]
      : (ordenados[meio - 1] + ordenados[meio]) / 2;

  // 5 minutos = 300 segundos
  return mediana < 300;
}

/**
 * Selo SUPER_FORNECEDOR:
 * Nota média >= 4.8 com >= 10 avaliações (contratações + Agora)
 * e < 5% de cancelamento pelo fornecedor nos últimos 90 dias.
 */
export function calcularSeloSuperFornecedor(params: ParametrosSuperFornecedor): boolean {
  const {
    notaMedia,
    totalAvaliacoes,
    totalCancelamentosPeloFornecedor90d,
    totalPedidosOuContratacoes90d,
  } = params;

  if (notaMedia === null || notaMedia < 4.8 || totalAvaliacoes < 10) {
    return false;
  }

  if (totalPedidosOuContratacoes90d === 0) {
    return totalCancelamentosPeloFornecedor90d === 0;
  }

  const taxaCancelamento =
    (totalCancelamentosPeloFornecedor90d / totalPedidosOuContratacoes90d) * 100;
  return taxaCancelamento < 5;
}

/**
 * Selo ORGANIZADOR_CONFIAVEL:
 * Nota média >= 4.7 com >= 5 avaliações
 * e nenhum (0) cancelamento em cima da hora nos últimos 90 dias.
 */
export function calcularSeloOrganizadorConfiavel(params: ParametrosOrganizadorConfiavel): boolean {
  const { notaMedia, totalAvaliacoes, cancelamentosEmCimaDaHora90d } = params;

  if (notaMedia === null || notaMedia < 4.7 || totalAvaliacoes < 5) {
    return false;
  }

  return cancelamentosEmCimaDaHora90d === 0;
}

/**
 * Status que indicam que o pedido já foi aceito.
 * Cancelamentos após o aceite contam como "em cima da hora".
 */
export const STATUS_APOS_ACEITE = ['ACEITO', 'PREPARANDO', 'A_CAMINHO', 'PRONTO'] as const;

export function ehCancelamentoEmCimaDaHora(statusAtual: string): boolean {
  return STATUS_APOS_ACEITE.includes(statusAtual as any);
}
