import { PapelAvaliacao } from '../../../generated/prisma/client';

/** Etiquetas de 1 toque permitidas em avaliações de contratações feitas pelo organizador (avaliando fornecedor). */
export const ETIQUETAS_CONTRATACAO_PARA_FORNECEDOR = [
  'PONTUAL',
  'ATENDIMENTO_TOP',
  'CAPRICHADO',
  'QUALIDADE_IMPECAVEL',
  'CUMPRIU_COMBINADO',
  'COMUNICACAO_CLARA',
] as const;

/** Etiquetas de 1 toque permitidas em avaliações de contratações feitas pelo fornecedor (avaliando cliente). */
export const ETIQUETAS_CONTRATACAO_PARA_CLIENTE = [
  'EDUCADO',
  'PAGOU_CERTINHO',
  'COMUNICACAO_CLARA',
  'LOCAL_ORGANIZADO',
  'RESPEITOU_HORARIOS',
] as const;

/** Rótulos em português para todas as etiquetas (Contratações + Combina Agora). */
export const ROTULOS_ETIQUETAS: Record<string, string> = {
  // Etiquetas de fornecedor (Agora + Contratação)
  PONTUAL: 'Pontual',
  GELADA: 'Bem gelada',
  QUENTINHA: 'Quentinha',
  BEM_EMBALADO: 'Bem embalado',
  ATENDIMENTO_TOP: 'Atendimento top',
  CAPRICHADO: 'Caprichado',
  QUALIDADE_IMPECAVEL: 'Qualidade impecável',
  CUMPRIU_COMBINADO: 'Cumpriu o combinado',
  COMUNICACAO_CLARA: 'Comunicação clara',

  // Etiquetas de cliente / organizador (Agora + Contratação)
  EDUCADO: 'Educado',
  PONTUAL_NA_RETIRADA: 'Pontual na retirada',
  ENDERECO_CERTO: 'Endereço certo',
  PAGOU_CERTINHO: 'Pagou certinho',
  LOCAL_ORGANIZADO: 'Local organizado',
  RESPEITOU_HORARIOS: 'Respeitou horários',
};

export function rotuloEtiqueta(codigo: string): string {
  return ROTULOS_ETIQUETAS[codigo] ?? codigo;
}

export function validarEtiquetasContratacao(
  autor: PapelAvaliacao,
  etiquetas?: string[],
): { valido: boolean; motivo?: string; sanitizadas: string[] } {
  if (!etiquetas || etiquetas.length === 0) {
    return { valido: true, sanitizadas: [] };
  }

  const unicas = [...new Set(etiquetas)];
  if (unicas.length > 3) {
    return {
      valido: false,
      motivo: 'Selecione no máximo 3 etiquetas.',
      sanitizadas: [],
    };
  }

  const permitidas: readonly string[] =
    autor === PapelAvaliacao.ORGANIZADOR
      ? ETIQUETAS_CONTRATACAO_PARA_FORNECEDOR
      : ETIQUETAS_CONTRATACAO_PARA_CLIENTE;

  for (const e of unicas) {
    if (!permitidas.includes(e)) {
      return {
        valido: false,
        motivo: `Etiqueta "${e}" não é permitida para este perfil.`,
        sanitizadas: [],
      };
    }
  }

  return { valido: true, sanitizadas: unicas };
}
