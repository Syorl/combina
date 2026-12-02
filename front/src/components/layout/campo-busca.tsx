'use client';

import { Icone } from '@/components/ui/icones';

/** Pede à busca global (montada no cabeçalho) para abrir. */
export const abrirBusca = () => window.dispatchEvent(new Event('combina:abrir-busca'));

const TEXTO = 'Buscar fornecedor, evento ou contratação';

/**
 * Cara de campo de busca que abre a busca global (Ctrl+K ou /).
 * `topo`: o campo no topo do conteúdo (computador); `grande`: a busca grande no Início do celular.
 */
export function CampoBusca({ variante = 'topo' }: { variante?: 'topo' | 'grande' }) {
  if (variante === 'grande') {
    return (
      <button
        type="button"
        onClick={abrirBusca}
        aria-haspopup="dialog"
        className="sem-pilula flex min-h-14 w-full items-center gap-3 rounded-[12px] border border-combina-border-base bg-combina-surface px-4 text-left text-[15px] font-medium text-combina-text-muted transition-colors hover:border-combina-primary md:hidden"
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
      aria-keyshortcuts="Control+K Meta+K /"
      className="sem-pilula hidden min-h-11 w-full items-center gap-2.5 rounded-[12px] border border-combina-border-base bg-combina-surface px-3.5 text-left text-sm font-medium text-combina-text-muted transition-colors hover:border-combina-primary hover:text-combina-dark md:flex"
    >
      <Icone nome="busca" tamanho={18} className="text-combina-text-muted" />
      <span className="flex-1 truncate">{TEXTO}</span>
      <kbd aria-hidden="true" className="rounded-[6px] border border-combina-border-base bg-combina-background px-1.5 py-0.5 text-[11px] font-semibold text-combina-text-muted">
        Ctrl K
      </kbd>
    </button>
  );
}
