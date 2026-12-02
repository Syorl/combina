/**
 * Interpreta `TRUST_PROXY` para o Express. Padrão desligado: sem isso, `X-Forwarded-For`
 * é ignorado e `req.ip` é sempre o endereço de quem abriu a conexão.
 *
 * Aceita:
 * - IPs/CIDRs específicos (ex.: `172.29.77.10`) ou presets do Express (`loopback`);
 * - `cloudrun`: exatamente 1 salto confiável (Google Front End gerenciado do Cloud Run);
 * - `render`: exatamente 1 salto confiável (proxy reverso gerenciado do Render).
 *
 * Nunca aceita `true`, `*`, `0.0.0.0/0`, `::/0` ou número genérico de saltos, para evitar
 * configuração permissiva por acidente quando a porta da API fica exposta diretamente.
 */
export function interpretarTrustProxy(valor: string | undefined): false | number | string {
  const texto = valor?.trim() ?? '';
  if (texto === '' || texto.toLowerCase() === 'false') {
    return false;
  }
  const minusculo = texto.toLowerCase();
  if (minusculo === 'cloudrun' || minusculo === 'render') {
    return 1;
  }
  const entradas = texto.split(',').map((e) => e.trim().toLowerCase());
  const generico = entradas.some((e) => ['true', '*', '0.0.0.0/0', '::/0'].includes(e) || /^\d+$/.test(e));
  if (generico) {
    throw new Error('TRUST_PROXY deve listar IPs/sub-redes específicos do proxy confiável (ou "cloudrun"/"render"), não "true", "*" ou número de saltos.');
  }
  return entradas.join(',');
}
