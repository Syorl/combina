/**
 * Escapa um valor para uso em campo CSV conforme RFC 4180,
 * com proteção ativa contra CSV Formula Injection (=, +, -, @, tab, retorno).
 */
export function escaparCampoCsv(valor: unknown): string {
  if (valor === null || valor === undefined) {
    return '""';
  }

  const texto = String(valor).trim();

  // Proteção contra CSV Injection: prefixa com apóstrofo caso comece com caracteres executáveis em planilhas
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;

  // Escapa aspas duplas internas duplicando-as
  const escapado = seguro.replace(/"/g, '""');

  return `"${escapado}"`;
}
