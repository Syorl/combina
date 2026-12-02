'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';

const CHAVE = 'combina:cookies-v1';

function dispensado(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
}

/**
 * Aviso discreto, só informativo: o Combina usa apenas cookies essenciais e de preferência (sessão, tema, cidade).
 * Dispensável; a escolha fica no aparelho. No servidor assume "já visto" e só aparece depois de hidratar.
 */
export function AvisoCookies() {
  const visto = useSyncExternalStore(
    () => () => {},
    dispensado,
    () => true,
  );
  const [fechado, setFechado] = useState(false);
  if (visto || fechado) return null;
  return (
    <aside
      aria-label="Aviso de cookies"
      className="vidro-regular vidro-pop fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-xs items-center justify-between gap-3 border border-combina-border-base px-3.5 py-2.5 text-xs leading-4 md:inset-x-auto md:bottom-4 md:left-4 md:mx-0 md:max-w-sm"
    >
      <p className="text-combina-text-subtle">
        Só <strong className="text-combina-dark">cookies essenciais</strong> (sessão, tema e cidade).{' '}
        <Link href="/privacidade#cookies" className="font-bold text-combina-primary-dark underline underline-offset-2">Privacidade</Link>.
      </p>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(CHAVE, '1');
          } catch {
            /* sem armazenamento: some só desta vez */
          }
          setFechado(true);
        }}
        className="sem-pilula inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-combina-dark px-4 text-xs font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
      >
        Entendi
      </button>
    </aside>
  );
}
