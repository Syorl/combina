/** Máscara de telefone brasileiro: (11) 98765-4321 ou (11) 3456-7890, enquanto digita. */
export function mascararTelefone(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const TELEFONE_VALIDO = /^\(\d{2}\) \d{4,5}-\d{4}$/;

/**
 * Máscara de moeda BRL sobre os dígitos (centavos), sem float: "123456" → "1.234,56".
 * Aceita também o decimal canônico da API ("1234.5" → "1.234,50") ao preencher um valor existente.
 */
export function mascararMoeda(texto: string): string {
  const canonico = /^(\d+)\.(\d{1,2})$/.exec(texto.trim());
  const digitos = canonico ? `${canonico[1]}${canonico[2].padEnd(2, '0')}` : texto.replace(/\D/g, '');
  const limpo = digitos.replace(/^0+/, '').slice(0, 12);
  if (!limpo) return '';
  const cheio = limpo.padStart(3, '0');
  const inteiro = cheio.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${inteiro},${cheio.slice(-2)}`;
}
