import { NextResponse, type NextRequest } from 'next/server';

function origensDeConexaoRuntime(): string[] {
  const fontes = new Set<string>(["'self'"]);
  const candidatas = [
    process.env.NEXT_PUBLIC_SOCKET_URL,
    process.env.SOCKET_URL_PUBLICA,
    process.env.SITE_URL,
  ];
  for (const bruta of candidatas) {
    if (!bruta) continue;
    try {
      const url = new URL(bruta.trim());
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        fontes.add(url.origin);
        const wsProto = url.protocol === 'https:' ? 'wss:' : 'ws:';
        fontes.add(`${wsProto}//${url.host}`);
      }
    } catch {
      // ignora valor inválido
    }
  }
  return [...fontes];
}

/**
 * Em produção (sem nginx na frente), envia a CSP em runtime para que `SOCKET_URL_PUBLICA`
 * injetada no container/Cloud Run entre em `connect-src` sem exigir rebuild da imagem.
 * Em VPS atrás do nginx, defina `CSP_NO_NEXT=false` para evitar cabeçalho duplicado.
 */
export function proxy(_request: NextRequest) {
  const resposta = NextResponse.next();

  if (process.env.NODE_ENV !== 'development' && process.env.CSP_NO_NEXT !== 'false') {
    const connectSrc = origensDeConexaoRuntime().join(' ');
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://tile.openstreetmap.org",
      "font-src 'self' data:",
      `connect-src ${connectSrc}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join('; ');
    resposta.headers.set('Content-Security-Policy', csp);
  }

  return resposta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
