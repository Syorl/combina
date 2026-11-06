export const ETIQUETAS_CLIENTE_PARA_FORNECEDOR = [
  'PONTUAL',
  'GELADA',
  'QUENTINHA',
  'BEM_EMBALADO',
  'ATENDIMENTO_TOP',
  'CAPRICHADO',
] as const;

export const ETIQUETAS_FORNECEDOR_PARA_CLIENTE = [
  'EDUCADO',
  'PONTUAL_NA_RETIRADA',
  'ENDERECO_CERTO',
  'PAGOU_CERTINHO',
] as const;

export type EtiquetaCliente = (typeof ETIQUETAS_CLIENTE_PARA_FORNECEDOR)[number];
export type EtiquetaFornecedor = (typeof ETIQUETAS_FORNECEDOR_PARA_CLIENTE)[number];
export type EtiquetaAgora = EtiquetaCliente | EtiquetaFornecedor;

export function validarEtiquetas(
  papel: 'ORGANIZADOR' | 'FORNECEDOR',
  etiquetas: string[],
): { valido: boolean; motivo?: string } {
  if (!Array.isArray(etiquetas)) {
    return { valido: false, motivo: 'Etiquetas deve ser uma lista de strings.' };
  }

  if (etiquetas.length > 3) {
    return { valido: false, motivo: 'É permitido selecionar no máximo 3 etiquetas.' };
  }

  const permitidas: readonly string[] =
    papel === 'ORGANIZADOR'
      ? ETIQUETAS_CLIENTE_PARA_FORNECEDOR
      : ETIQUETAS_FORNECEDOR_PARA_CLIENTE;

  for (const e of etiquetas) {
    if (!permitidas.includes(e)) {
      return {
        valido: false,
        motivo: `Etiqueta "${e}" não é permitida para o perfil ${papel}.`,
      };
    }
  }

  return { valido: true };
}

/**
 * Verifica se a avaliação deve ser revelada:
 * - Quando as duas partes já avaliaram, OU
 * - Após 72 horas da criação da primeira avaliação.
 */
export function deveRevelarAvaliacao(
  ambasAvaliaram: boolean,
  criadoEmPrimeira: Date | string,
  agora: Date = new Date(),
): boolean {
  if (ambasAvaliaram) {
    return true;
  }

  const dataPrimeira =
    typeof criadoEmPrimeira === 'string' ? new Date(criadoEmPrimeira) : criadoEmPrimeira;
  const prazo72hMs = dataPrimeira.getTime() + 72 * 60 * 60 * 1000;

  return agora.getTime() >= prazo72hMs;
}
