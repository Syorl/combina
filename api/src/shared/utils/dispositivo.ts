/** Resumo legível do navegador e do sistema (ex.: "Edge no Windows"). Nunca guarda o User-Agent inteiro. */
export function resumirDispositivo(userAgent?: string): string {
  const ua = (userAgent ?? '').slice(0, 300);
  if (!ua) return 'Dispositivo desconhecido';
  const navegador = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const sistema = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : null;
  return sistema ? `${navegador} no ${sistema}` : navegador;
}

/** Esconde o fim do IP: 189.12.34.56 vira 189.12.*.* e 2001:db8:1:2::1 vira 2001:db8:*. */
export function mascararIp(ip?: string): string | null {
  if (!ip) return null;
  const limpo = ip.replace(/^::ffff:/, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(limpo)) {
    const [a, b] = limpo.split('.');
    return `${a}.${b}.*.*`;
  }
  if (limpo.includes(':')) {
    const [a, b] = limpo.split(':');
    return `${a || '0'}:${b || '0'}:*`;
  }
  return null;
}
