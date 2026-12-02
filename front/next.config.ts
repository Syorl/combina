import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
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
