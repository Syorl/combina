'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { m } from 'motion/react';
import { useId } from 'react';
import { MOLA } from '@/components/ui/movimento';
import { SeloNaoLidas } from './conversas-ao-vivo';
import { Icone, type NomeIcone } from '@/components/ui/icones';

export interface ItemNavegacao {
  href: string;
  rotulo: string;
  icone: NomeIcone;
}

/** `/painel` só é ativo na própria rota; as demais valem também para sub-rotas. */
function ativo(caminho: string, href: string): boolean {
  return href === '/painel' ? caminho === href : caminho === href || caminho.startsWith(`${href}/`);
}

/** Navegação principal do computador (links em pílula, como no design). */
export function NavegacaoDesktop({ itens, conversasNaoLidas = 0 }: { itens: ItemNavegacao[]; conversasNaoLidas?: number }) {
  const caminho = usePathname();
  const grupo = useId();
  return (
    <nav aria-label="Navegação principal" className="hidden flex-1 flex-wrap gap-0.5 md:flex">
      {itens.map((item) => {
        const atual = ativo(caminho, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? 'page' : undefined}
            className={`relative whitespace-nowrap rounded-xl px-2.5 py-3 text-sm transition-colors 2xl:px-3.5 ${atual ? 'font-bold text-combina-primary-dark' : 'font-semibold text-combina-text-subtle hover:bg-combina-background hover:text-combina-primary-hover'}`}
          >
            {atual ? <m.span layoutId={`aba-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-0 -z-0 rounded-xl bg-combina-primary-light" /> : null}
            <span className="relative inline-flex items-center gap-1.5">{item.rotulo}{item.href === '/conversas' ? <SeloNaoLidas inicial={conversasNaoLidas} /> : null}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior do celular (até 5 itens com ícone e rótulo). */
export function BarraInferior({ itens, conversasNaoLidas = 0 }: { itens: ItemNavegacao[]; conversasNaoLidas?: number }) {
  const caminho = usePathname();
  const grupo = useId();
  return (
    <nav
      aria-label="Navegação principal"
      className="vidro-regular vidro-barra fixed inset-x-0 bottom-0 z-30 grid border-t border-combina-border-base px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      style={{ gridTemplateColumns: `repeat(${itens.length}, minmax(0, 1fr))` }}
    >
      {itens.map((item) => {
        const atual = ativo(caminho, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? 'page' : undefined}
            className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-center ${itens.length > 5 ? 'text-[10px] leading-tight' : 'text-[11px]'} ${atual ? 'font-bold text-combina-primary' : 'font-semibold text-combina-text-muted'}`}
          >
            {atual ? <m.span layoutId={`aba-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-x-2 -top-2 h-1 rounded-full bg-combina-primary" /> : null}
            <span className="relative">
              <Icone nome={item.icone} tamanho={22} />
              {item.href === '/conversas' ? <SeloNaoLidas inicial={conversasNaoLidas} classe="absolute -right-3 -top-1.5 border-2 border-combina-surface" /> : null}
            </span>
            <span>{item.rotulo}</span>
          </Link>
        );
      })}
    </nav>
  );
}
