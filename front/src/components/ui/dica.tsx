'use client';

import { AnimatePresence, m } from 'motion/react';
import { useState, useSyncExternalStore } from 'react';
import { Icone } from './icones';

const prefixo = 'combina:dica:';

function lida(id: string): boolean {
  try {
    return localStorage.getItem(prefixo + id) === '1';
  } catch {
    return false;
  }
}

/**
 * Dica de primeira vez (coachmark curto): aparece uma vez por aparelho, some ao tocar em "Entendi" e fica guardada
 * em `localStorage`. Sem armazenamento disponível ela aparece de novo, o que não atrapalha. Não bloqueia nada.
 */
export function Dica({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  const jaLida = useSyncExternalStore(
    () => () => {},
    () => lida(id),
    () => true, // no servidor assume lida: a dica só entra depois de hidratar, sem divergência
  );
  const [dispensada, setDispensada] = useState(false);
  const mostrar = !jaLida && !dispensada;
  return (
    <AnimatePresence>
      {mostrar ? (
        <m.aside
          role="note"
          aria-label={titulo}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-start gap-3 rounded-[18px] border border-combina-primary/30 bg-combina-primary-light p-4 text-sm text-combina-dark"
        >
          <Icone nome="ajuda" tamanho={20} className="mt-0.5 shrink-0 text-combina-primary-dark" />
          <div className="flex-1">
            <p className="font-extrabold">{titulo}</p>
            <p className="text-combina-text-muted">{children}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(prefixo + id, '1');
              } catch {
                /* sem armazenamento: some só desta vez */
              }
              setDispensada(true);
            }}
            className="sem-pilula inline-flex min-h-11 shrink-0 items-center rounded-full px-3 font-bold text-combina-primary-dark underline"
          >
            Entendi
          </button>
        </m.aside>
      ) : null}
    </AnimatePresence>
  );
}
