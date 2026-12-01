'use client';

import { Icone } from '@/components/ui/icones';

/** Pede à busca global (montada no cabeçalho) para abrir. */
export const abrirBusca = () => window.dispatchEvent(new Event('combina:abrir-busca'));

const TEXTO = 'Buscar fornecedor, evento ou contratação';

/**
 * Cara de campo de busca que abre a busca global. `topo`: o campo do centro do cabeçalho (só no computador);
 * `grande`: a busca grande logo abaixo do topo do Início.
 */
export function CampoBusca({ variante = 'topo' }: { variante?: 'topo' | 'grande' }) {
  if (variante === 'grande') {
    return (
      <button
        type="button"
        onClick={abrirBusca}
        aria-haspopup="dialog"
        className="sem-pilula flex min-h-14 w-full items-center gap-3 rounded-2xl bg-combina-surface px-4 text-left text-[15px] font-semibold text-combina-text-muted shadow-card ring-1 ring-combina-border-light transition-shadow hover:shadow-marca md:hidden"
      >
        <Icone nome="busca" className="text-combina-primary" />
        <span className="truncate">{TEXTO}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={abrirBusca}
      aria-haspopup="dialog"
      aria-keyshortcuts="/"
      className="sem-pilula hidden min-h-11 w-full items-center gap-2.5 rounded-full border border-combina-border-base bg-combina-background/70 px-4 text-left text-sm font-semibold text-combina-text-muted transition-colors hover:border-combina-border-focus hover:bg-combina-surface md:flex"
    >
      <Icone nome="busca" tamanho={18} />
      <span className="flex-1 truncate">{TEXTO}</span>
      <kbd aria-hidden="true" className="rounded-md border border-combina-border-base px-1.5 text-xs font-bold">/</kbd>
    </button>
  );
}
