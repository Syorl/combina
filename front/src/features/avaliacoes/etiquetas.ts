/** Etiquetas de 1 toque para avaliações de contratações e pedidos do Combina Agora. */

export const ETIQUETAS_CONTRATACAO_PARA_FORNECEDOR: ReadonlyArray<readonly [string, string]> = [
  ['PONTUAL', 'Pontual'],
  ['ATENDIMENTO_TOP', 'Atendimento top'],
  ['CAPRICHADO', 'Caprichado'],
  ['QUALIDADE_IMPECAVEL', 'Qualidade impecável'],
  ['CUMPRIU_COMBINADO', 'Cumpriu o combinado'],
  ['COMUNICACAO_CLARA', 'Comunicação clara'],
];

export const ETIQUETAS_CONTRATACAO_PARA_CLIENTE: ReadonlyArray<readonly [string, string]> = [
  ['EDUCADO', 'Educado'],
  ['PAGOU_CERTINHO', 'Pagou certinho'],
  ['COMUNICACAO_CLARA', 'Comunicação clara'],
  ['LOCAL_ORGANIZADO', 'Local organizado'],
  ['RESPEITOU_HORARIOS', 'Respeitou horários'],
];

export const ETIQUETAS_AGORA_PARA_CLIENTE: ReadonlyArray<readonly [string, string]> = [
  ['EDUCADO', 'Educado'],
  ['PONTUAL_NA_RETIRADA', 'Pontual na retirada'],
  ['ENDERECO_CERTO', 'Endereço certo'],
  ['PAGOU_CERTINHO', 'Pagou certinho'],
];

export const ROTULOS_TODAS_ETIQUETAS: Record<string, string> = {
  PONTUAL: 'Pontual',
  GELADA: 'Bem gelada',
  QUENTINHA: 'Quentinha',
  BEM_EMBALADO: 'Bem embalado',
  ATENDIMENTO_TOP: 'Atendimento top',
  CAPRICHADO: 'Caprichado',
  QUALIDADE_IMPECAVEL: 'Qualidade impecável',
  CUMPRIU_COMBINADO: 'Cumpriu o combinado',
  COMUNICACAO_CLARA: 'Comunicação clara',
  EDUCADO: 'Educado',
  PONTUAL_NA_RETIRADA: 'Pontual na retirada',
  ENDERECO_CERTO: 'Endereço certo',
  PAGOU_CERTINHO: 'Pagou certinho',
  LOCAL_ORGANIZADO: 'Local organizado',
  RESPEITOU_HORARIOS: 'Respeitou horários',
};

export function rotuloEtiqueta(codigo: string): string {
  return ROTULOS_TODAS_ETIQUETAS[codigo] ?? codigo;
}
