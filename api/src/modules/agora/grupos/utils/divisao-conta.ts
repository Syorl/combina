export interface ParticipanteConfirmado {
  id: string;
  apelido: string;
}

export interface ItemDivisaoIgual {
  participanteId: string;
  apelido: string;
  valorSugerido: string;
}

export interface ItemDivisaoManual {
  participanteId: string;
  valor: number | string;
  acertou?: boolean;
}

export interface ResultadoValidacaoManual {
  valido: boolean;
  totalEsperado: string;
  totalCalculado: string;
  diferenca: string;
}

export interface DadosItemReembolso {
  nome: string;
  quantidade: number;
  precoUnitario: string;
  subtotal: string;
}

export interface ParametrosResumoReembolso {
  nomeEmpresa: string;
  limitePorPessoa?: number | string | null;
  data: string;
  local: string;
  fornecedor: {
    nomeComercial: string;
    cnpj?: string | null;
  };
  itens: DadosItemReembolso[];
  totalPedido: number | string;
  participantesConfirmados: string[]; // Apelidos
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

/**
 * Calcula a divisão igualitária do total entre os participantes confirmados.
 * Trata os centavos de resto distribuindo-os para os primeiros participantes,
 * garantindo que a soma dos centavos bata exatamente com o total.
 */
export function calcularDivisaoIgual(
  total: number | string,
  confirmados: ParticipanteConfirmado[],
): ItemDivisaoIgual[] {
  const totalNum = typeof total === 'string' ? parseFloat(total) : total;
  if (!confirmados || confirmados.length === 0 || isNaN(totalNum) || totalNum <= 0) {
    return (confirmados || []).map((c) => ({
      participanteId: c.id,
      apelido: c.apelido,
      valorSugerido: '0.00',
    }));
  }

  const totalCentavos = Math.round(totalNum * 100);
  const n = confirmados.length;
  const baseCentavos = Math.floor(totalCentavos / n);
  const sobraCentavos = totalCentavos % n;

  return confirmados.map((c, index) => {
    const centavosDeste = baseCentavos + (index < sobraCentavos ? 1 : 0);
    return {
      participanteId: c.id,
      apelido: c.apelido,
      valorSugerido: (centavosDeste / 100).toFixed(2),
    };
  });
}

/**
 * Valida se os valores manuais atribuídos aos participantes cobrem o total do pedido.
 */
export function validarDivisaoManual(
  total: number | string,
  itens: ItemDivisaoManual[],
): ResultadoValidacaoManual {
  const totalNum = typeof total === 'string' ? parseFloat(total) : total;
  const totalCentavos = Math.round(totalNum * 100);

  let somaCentavos = 0;
  for (const item of itens) {
    const v = typeof item.valor === 'string' ? parseFloat(item.valor) : item.valor;
    if (!isNaN(v) && v > 0) {
      somaCentavos += Math.round(v * 100);
    }
  }

  const diferencaCentavos = somaCentavos - totalCentavos;
  const valido = diferencaCentavos === 0;

  return {
    valido,
    totalEsperado: (totalCentavos / 100).toFixed(2),
    totalCalculado: (somaCentavos / 100).toFixed(2),
    diferenca: (diferencaCentavos / 100).toFixed(2),
  };
}

/**
 * Gera o resumo estruturado para reembolso em happy hour da empresa.
 */
export function gerarResumoReembolso(dados: ParametrosResumoReembolso): ResumoReembolso {
  const totalPedidoNum =
    typeof dados.totalPedido === 'string' ? parseFloat(dados.totalPedido) : dados.totalPedido;
  const totalPedidoCentavos = Math.round(totalPedidoNum * 100);

  const confirmadosCount = dados.participantesConfirmados.length;
  let limiteCentavosPorPessoa: number | null = null;

  if (dados.limitePorPessoa !== undefined && dados.limitePorPessoa !== null) {
    const limiteNum =
      typeof dados.limitePorPessoa === 'string'
        ? parseFloat(dados.limitePorPessoa)
        : dados.limitePorPessoa;
    if (!isNaN(limiteNum) && limiteNum > 0) {
      limiteCentavosPorPessoa = Math.round(limiteNum * 100);
    }
  }

  let valorReembolsavelCentavos = totalPedidoCentavos;
  if (limiteCentavosPorPessoa !== null) {
    const tetoEmpresaCentavos = limiteCentavosPorPessoa * confirmadosCount;
    valorReembolsavelCentavos = Math.min(totalPedidoCentavos, tetoEmpresaCentavos);
  }

  const excedenteCentavos = Math.max(0, totalPedidoCentavos - valorReembolsavelCentavos);
  const excedentePorPessoaCentavos =
    confirmadosCount > 0 && excedenteCentavos > 0
      ? Math.round(excedenteCentavos / confirmadosCount)
      : 0;

  return {
    nomeEmpresa: dados.nomeEmpresa,
    limitePorPessoa:
      limiteCentavosPorPessoa !== null ? (limiteCentavosPorPessoa / 100).toFixed(2) : null,
    data: dados.data,
    local: dados.local,
    fornecedor: {
      nomeComercial: dados.fornecedor.nomeComercial,
      cnpj: dados.fornecedor.cnpj ?? null,
    },
    itens: dados.itens,
    totalPedido: (totalPedidoCentavos / 100).toFixed(2),
    totalConfirmados: confirmadosCount,
    participantesConfirmados: dados.participantesConfirmados,
    valorReembolsavel: (valorReembolsavelCentavos / 100).toFixed(2),
    valorExcedente: (excedenteCentavos / 100).toFixed(2),
    excedentePorPessoa: (excedentePorPessoaCentavos / 100).toFixed(2),
  };
}
