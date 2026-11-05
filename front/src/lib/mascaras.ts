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

/**
 * Valor que já vem preenchido (da API ou de um rascunho). O decimal da API pode chegar sem casas ("35000" = R$ 35.000),
 * então só número puro, com ou sem ".dd", é lido como reais; o que já tem vírgula segue a máscara normal.
 */
export function mascararMoedaDaApi(texto: string): string {
  const api = /^(\d+)(?:\.(\d{1,2}))?$/.exec(texto.trim());
  return api ? mascararMoeda(`${api[1]}.${(api[2] ?? '').padEnd(2, '0')}`) : mascararMoeda(texto);
}

/** CNPJ com máscara 12.345.678/0001-90 (só números entram). */
export function mascararCnpj(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

/** Dígitos verificadores do CNPJ (mesma regra da API); rejeita sequências repetidas como 00.000.000/0000-00. */
export function cnpjValido(texto: string): boolean {
  const d = texto.replace(/\D/g, '');
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const digito = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = [...base].reduce((s, c, i) => s + Number(c) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = digito(d.slice(0, 12));
  const d2 = digito(d.slice(0, 12) + d1);
  return d1 === Number(d[12]) && d2 === Number(d[13]);
}
