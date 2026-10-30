import type { Criterio } from '@/types/dominio';

export const ROTULO_CRITERIO: Record<Criterio, string> = {
  qualidade: 'Qualidade do serviço',
  pontualidade: 'Pontualidade',
  comunicacao: 'Comunicação',
  cumpriuProposta: 'Cumpriu a proposta',
  custoBeneficio: 'Custo-benefício',
};

export const DESCRICAO_NOTA = ['', 'Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente'] as const;

/** Nota do servidor (decimal, às vezes string) como número com uma casa, em pt-BR. */
export const formatarNota = (n: number | string | null | undefined): string => (n === null || n === undefined ? '—' : Number(n).toFixed(1).replace('.', ','));
