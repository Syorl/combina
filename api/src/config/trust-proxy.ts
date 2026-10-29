/**
 * Interpreta `TRUST_PROXY` para o Express. Padrão desligado: sem isso, `X-Forwarded-For`
 * é ignorado e `req.ip` é sempre o endereço de quem abriu a conexão.
 * Aceita só IPs/CIDRs (ex.: `172.29.77.10`) ou presets do Express (`loopback`); nunca `true` genérico,
 * pois a porta da API também fica exposta no host e qualquer cliente forjaria o próprio IP.
 */
export function interpretarTrustProxy(valor: string | undefined): false | string {
  const texto = valor?.trim() ?? '';
  if (texto === '' || texto.toLowerCase() === 'false') {
    return false;
  }
  const entradas = texto.split(',').map((e) => e.trim().toLowerCase());
  const generico = entradas.some((e) => ['true', '*', '0.0.0.0/0', '::/0'].includes(e) || /^\d+$/.test(e));
  if (generico) {
    throw new Error('TRUST_PROXY deve listar IPs/sub-redes específicos do proxy confiável, não "true", "*" ou número de saltos.');
  }
  return entradas.join(',');
}
