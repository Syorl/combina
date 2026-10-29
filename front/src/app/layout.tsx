import type { Metadata } from 'next';
import '../styles/globals.css';

export const metadata: Metadata = { title: 'Plataforma de Eventos' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
