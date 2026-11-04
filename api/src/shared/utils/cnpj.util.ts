/**
 * Validador oficial de CNPJ conforme algoritmo da Receita Federal.
 */
export function validarCnpj(cnpj: string | null | undefined): boolean {
  if (!cnpj) return false;

  const limpo = cnpj.replace(/\D/g, '');

  if (limpo.length !== 14) return false;

  // Rejeita sequências repetidas como 00000000000000, 11111111111111, etc.
  if (/^(\d)\1{13}$/.test(limpo)) return false;

  // Primeiro dígito verificador
  let tamanho = 12;
  let numeros = limpo.substring(0, tamanho);
  let soma = 0;
  let pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += Number(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== Number(limpo.charAt(12))) return false;

  // Segundo dígito verificador
  tamanho = 13;
  numeros = limpo.substring(0, tamanho);
  soma = 0;
  pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += Number(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== Number(limpo.charAt(13))) return false;

  return true;
}

export function formatarCnpj(cnpj: string): string {
  const limpo = cnpj.replace(/\D/g, '');
  if (limpo.length !== 14) return cnpj;
  return limpo.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}
