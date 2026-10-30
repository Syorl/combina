import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { ViewTransition } from 'react';
import { InstalarApp } from '@/components/pwa/instalar-app';
import { FaixaSemConexao } from '@/components/pwa/rede';
import { RegistrarServiceWorker } from '@/components/pwa/service-worker';
import { Toaster } from '@/components/ui/toasts';
import '../styles/globals.css';

// Plus Jakarta Sans (variável, 200–800), servida do próprio site: sem pedido a terceiros e sem rede no build.
const jakarta = localFont({
  src: './fonts/PlusJakartaSans-latin.woff2',
  weight: '200 800',
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Combina', template: '%s · Combina' },
  description: 'Planejamento de eventos, do pedido ao dia da festa.',
  applicationName: 'Combina',
  // iOS: abre em tela cheia quando adicionado à Tela de Início.
  appleWebApp: { capable: true, title: 'Combina', statusBarStyle: 'default' },
  icons: { icon: '/icones/icone-192.png', apple: '/icones/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: '#D9381E', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="font-sans antialiased">
        {/* Transição de página: fade + leve deslize (CSS em globals.css); elementos com `name` fazem o morph entre telas. */}
        <ViewTransition default="auto">{children}</ViewTransition>
        <FaixaSemConexao />
        <RegistrarServiceWorker />
        <InstalarApp />
        <Toaster />
      </body>
    </html>
  );
}
