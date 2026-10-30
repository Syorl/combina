import type { MetadataRoute } from 'next';

/** Manifesto do app instalável (servido em /manifest.webmanifest). Cores e nome seguem o tema Combina. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Combina',
    short_name: 'Combina',
    description: 'Planejamento de eventos, do pedido ao dia da festa.',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#D9381E',
    icons: [
      { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
