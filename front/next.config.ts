import type { NextConfig } from 'next';

function cabecalhosSeguranca(): Array<{ key: string; value: string }> {
  const emProducao = process.env.NODE_ENV === 'production';
  const httpsAtivo = emProducao && process.env.COOKIE_SEGURO !== 'false';

  const lista: Array<{ key: string; value: string }> = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self), payment=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ];

  if (httpsAtivo) {
    lista.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' });
  }

  // A CSP é aplicada em runtime em `src/proxy.ts` para ler `SOCKET_URL_PUBLICA` do ambiente sem exigir rebuild.
  return lista;
}

const config: NextConfig = {
  // Na Vercel (VERCEL=1) usa o output nativo; em Docker/App Hosting/Cloud Run mantém `standalone`.
  output: process.env.VERCEL ? undefined : 'standalone',
  poweredByHeader: false,
  async headers() {
    const seguranca = cabecalhosSeguranca();
    return [
      {
        source: '/:path*',
        headers: seguranca,
      },
      {
        // O navegador precisa revalidar o service worker a cada visita; cache longo travaria atualizações.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
      // Respostas do BFF carregam dados da pessoa logada: nunca em cache compartilhado (f9-13). As rotas que
      // definem o próprio Cache-Control (ex.: contrato, anexos) continuam valendo.
      { source: '/bff/:caminho*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
      { source: '/offline.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/manifest.webmanifest', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, must-revalidate' }] },
      { source: '/icones/:arquivo', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
    ];
  },
};

export default config;
