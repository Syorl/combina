export type Tema = 'sistema' | 'claro' | 'escuro';
export const TEMAS: Tema[] = ['sistema', 'claro', 'escuro'];

/** Valor do cookie `tema` já validado; qualquer outra coisa vira "sistema". */
export function lerTema(valor: string | undefined): Tema {
  return TEMAS.includes(valor as Tema) ? (valor as Tema) : 'sistema';
}
