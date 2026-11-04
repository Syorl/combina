'use client';

import { usePathname } from 'next/navigation';
import { ListaConversas } from './lista-conversas';

/**
 * Moldura das conversas. A lista fica montada (e conectada ao tempo real) o tempo todo; o que muda é o que aparece:
 * no celular, a lista em `/conversas` e a conversa em `/conversas/[id]`; no computador, as duas colunas.
 */
export function ShellConversas({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  const aberta = caminho.split('/')[2] ?? null; // id da conversa aberta, se houver
  return (
    <main className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-4 px-0 pb-20 pt-0 md:grid-cols-[minmax(300px,380px)_1fr] md:px-8 md:pb-6 md:pt-6">
      <h1 className="sr-only">Conversas</h1>
      <section aria-label="Lista de conversas" className={`${aberta ? 'hidden md:flex' : 'flex'} min-h-0 min-w-0 flex-col md:h-[calc(100dvh-7.5rem)]`}>
        <ListaConversas aberta={aberta} />
      </section>
      <section aria-label="Conversa" className={`${aberta ? 'block' : 'hidden md:block'} min-w-0 px-4 pt-4 md:h-[calc(100dvh-7.5rem)] md:overflow-y-auto md:px-0 md:pt-0`}>
        {children}
      </section>
    </main>
  );
}
