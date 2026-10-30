import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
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
};

export const viewport: Viewport = { themeColor: '#D9381E', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
