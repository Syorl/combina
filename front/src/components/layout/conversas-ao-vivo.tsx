'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { assinarTotal, iniciar, lerTotal } from '@/features/conversas/ao-vivo';

/** Liga a caixa de conversas ao tempo real e põe o total de não lidas no título da aba do navegador. */
export function ConversasAoVivo({ inicial }: { inicial: number }) {
  useEffect(() => iniciar(inicial), [inicial]);
  const bruto = useSyncExternalStore(assinarTotal, lerTotal, () => inicial);
  const total = bruto < 0 ? inicial : bruto;
  useEffect(() => {
    const limpo = document.title.replace(/^\(\d+\+?\) /, '');
    document.title = total > 0 ? `(${total > 99 ? '99+' : total}) ${limpo}` : limpo;
  }, [total]);
  return null;
}

/** Selo com o total de não lidas, para a aba "Conversas". Some quando é zero. */
export function SeloNaoLidas({ inicial, classe = '' }: { inicial: number; classe?: string }) {
  const bruto = useSyncExternalStore(assinarTotal, lerTotal, () => inicial);
  const total = bruto < 0 ? inicial : bruto;
  if (total <= 0) return null;
  return (
    <span aria-label={`${total} ${total === 1 ? 'conversa não lida' : 'conversas não lidas'}`} className={`anim-salto flex min-w-[18px] items-center justify-center rounded-full bg-combina-primary px-1 text-[10px] font-extrabold leading-[18px] text-white ${classe}`}>
      {total > 99 ? '99+' : total}
    </span>
  );
}
