/**
 * Anonimiza/trunca endereços IP para conformidade com privacidade.
 * Exemplo: 192.168.1.45 -> 192.168.1.xxx
 * Exemplo: 2001:0db8:85a3:0000:0000:8a2e:0370:7334 -> 2001:0db8:85a3:xxxx
 */
export function anonimizarIp(ipBruto?: string | string[] | null): string {
  if (!ipBruto) return '0.0.0.xxx';

  const ipStr = Array.isArray(ipBruto) ? ipBruto[0] : ipBruto;
  const ip = ipStr.split(',')[0].trim();

  // IPv4 mapeado em IPv6 (::ffff:192.168.1.1)
  const limpo = ip.replace(/^::ffff:/, '');

  if (limpo === '::1' || limpo === '127.0.0.1') {
    return '127.0.0.xxx';
  }

  // IPv4
  if (limpo.includes('.')) {
    const partes = limpo.split('.');
    if (partes.length === 4) {
      return `${partes[0]}.${partes[1]}.${partes[2]}.xxx`;
    }
  }

  // IPv6
  if (limpo.includes(':')) {
    const partes = limpo.split(':');
    return `${partes.slice(0, 3).join(':')}::xxxx`;
  }

  return 'xxx.xxx.xxx.xxx';
}

export function truncarUserAgent(userAgent?: string | null): string {
  if (!userAgent) return 'Desconhecido';
  return userAgent.trim().slice(0, 150);
}
