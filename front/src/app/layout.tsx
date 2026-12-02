import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import { Suspense, ViewTransition } from 'react';
import { InstalarApp } from '@/components/pwa/instalar-app';
import { FaixaSemConexao } from '@/components/pwa/rede';
import { RegistrarServiceWorker } from '@/components/pwa/service-worker';
import { Movimento } from '@/components/ui/movimento';
import { AvisoCookies } from '@/components/ui/aviso-cookies';
import { ContainerDemo } from '@/components/demo/container-demo';
import { RastreadorRota } from '@/components/ui/rastreador-rota';
import { BarraNavegacao } from '@/components/ui/barra-navegacao';
import { Toaster } from '@/components/ui/toasts';
import { SITE_URL } from '@/lib/site';
import { lerTema } from '@/lib/tema';
import { idOffline } from '@/lib/offline';
import { obterUsuario } from '@/lib/sessao';
import '../styles/globals.css';

// Fontes locais servidas do próprio site: Bricolage Grotesque (títulos) e Instrument Sans (texto e interface).
const bricolage = localFont({
  src: './fonts/BricolageGrotesque-latin.woff2',
  weight: '600 800',
  variable: '--font-bricolage',
  display: 'swap',
});

const instrument = localFont({
  src: './fonts/InstrumentSans-latin.woff2',
  weight: '400 700',
  variable: '--font-instrument',
  display: 'swap',
});

export const metadata: Metadata = {
  // Base dos links absolutos (canônico, Open Graph) gerados a partir de caminhos relativos.
  metadataBase: new URL(SITE_URL),
  title: { default: 'Combina', template: '%s · Combina' },
  description: 'Planejamento de eventos, do pedido ao dia da festa.',
  applicationName: 'Combina',
  // iOS: abre em tela cheia quando adicionado à Tela de Início.
  appleWebApp: { capable: true, title: 'Combina', statusBarStyle: 'default' },
  icons: { icon: '/icones/icone-192.png', apple: '/icones/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};

/** `theme-color` do PWA acompanha o tema escolhido (Sistema muda com o aparelho). */
export async function generateViewport(): Promise<Viewport> {
  const tema = lerTema((await cookies()).get('tema')?.value);
  const themeColor = tema === 'claro' ? '#D6246E' : tema === 'escuro' ? '#14101C' : [{ media: '(prefers-color-scheme: light)', color: '#D6246E' }, { media: '(prefers-color-scheme: dark)', color: '#14101C' }];
  return { themeColor, width: 'device-width', initialScale: 1 };
}

// O tema vem do cookie `tema`, lido aqui no servidor: a primeira pintura já sai no modo certo, sem piscar.
export default async function RootLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  const tema = lerTema((await cookies()).get('tema')?.value);
  // Dono das páginas guardadas para leitura offline (hash do id, nunca o token): o service worker só guarda HTML com esta marca.
  const usuario = await obterUsuario();
  const donoOffline = usuario ? idOffline(usuario.id) : null;
  return (
    <html lang="pt-BR" data-tema={tema} className={`${instrument.variable} ${bricolage.variable}`}>
      <body className="font-sans antialiased">
        {donoOffline ? <meta name="combina-usuario" content={donoOffline} /> : null}
        {/* Transição de página: fade + leve deslize (CSS em globals.css); elementos com `name` fazem o morph entre telas. */}
        <Movimento>
          <ViewTransition default="auto">{children}</ViewTransition>
          {modal}
        </Movimento>
        <FaixaSemConexao />
        <RegistrarServiceWorker usuario={donoOffline} />
        <InstalarApp />
        <Suspense fallback={null}>
          <RastreadorRota />
          <BarraNavegacao />
        </Suspense>
        <Toaster />
        <AvisoCookies />
        <ContainerDemo />
      </body>
    </html>
  );
}
