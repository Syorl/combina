'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone, type NomeIcone } from '@/components/ui/icones';

export interface ItemAdmin {
  href: string;
  rotulo: string;
  icone: NomeIcone;
  contador?: number;
}

const ativo = (caminho: string, href: string) => caminho === href || caminho.startsWith(`${href}/`);

function Lista({ itens, aoNavegar }: { itens: ItemAdmin[]; aoNavegar?: () => void }) {
  const caminho = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {itens.map((i) => {
        const atual = ativo(caminho, i.href);
        return (
          <li key={i.href}>
            <Link
              href={i.href}
              onClick={aoNavegar}
              aria-current={atual ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-combina-primary ${atual ? 'bg-combina-primary-light font-bold text-combina-primary-dark' : 'font-semibold text-combina-text-subtle hover:bg-combina-background hover:text-combina-dark'}`}
            >
              <Icone nome={i.icone} tamanho={18} />
              <span className="flex-1">{i.rotulo}</span>
              {i.contador ? (
                <span className="min-w-6 rounded-full bg-combina-primary px-1.5 py-0.5 text-center text-[11px] font-extrabold leading-4 text-white tabular-nums">
                  <span className="sr-only">{i.contador} pendentes: </span>
                  <span aria-hidden="true">{i.contador > 99 ? '99+' : i.contador}</span>
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Barra lateral do computador. */
export function BarraLateralAdmin({ itens }: { itens: ItemAdmin[] }) {
  return (
    <aside className="hidden w-60 shrink-0 md:block">
      <nav aria-label="Áreas do admin" className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto py-8 pl-2">
        <Lista itens={itens} />
      </nav>
    </aside>
  );
}

/** No celular: botão que abre o menu completo numa folha. */
export function MenuAdminCelular({ itens }: { itens: ItemAdmin[] }) {
  const [aberta, setAberta] = useState(false);
  const caminho = usePathname();
  const atual = itens.find((i) => ativo(caminho, i.href));
  const total = itens.reduce((s, i) => s + (i.contador ?? 0), 0);
  return (
    <div className="px-4 pt-3 md:hidden">
      <button
        type="button"
        onClick={() => setAberta(true)}
        aria-haspopup="dialog"
        className="flex min-h-11 w-full items-center gap-2 rounded-full border border-combina-border-focus bg-combina-surface px-4 text-sm font-bold text-combina-dark"
      >
        <Icone nome="lista" tamanho={18} />
        <span className="flex-1 text-left">{atual?.rotulo ?? 'Menu do admin'}</span>
        {total > 0 ? <span className="rounded-full bg-combina-primary px-2 py-0.5 text-[11px] text-white tabular-nums">{total}</span> : null}
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo="Áreas do admin">
        <nav aria-label="Áreas do admin (menu)">
          <Lista itens={itens} aoNavegar={() => setAberta(false)} />
        </nav>
      </Folha>
    </div>
  );
}
