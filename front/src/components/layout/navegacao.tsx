'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
export function NavegacaoDesktop({ itens }: { itens: ItemNavegacao[] }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Navegação principal" className="hidden flex-1 flex-wrap gap-1 md:flex">
      {itens.map((item) => {
        const atual = ativo(caminho, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={atual ? 'page' : undefined}
            className={`rounded-xl px-3.5 py-3 text-sm transition-colors ${atual ? 'bg-combina-primary-light font-bold text-combina-primary-dark' : 'font-semibold text-combina-text-subtle hover:bg-combina-background hover:text-combina-primary-hover'}`}
          >
            {item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior do celular (até 5 itens com ícone e rótulo). */
export function BarraInferior({ itens }: { itens: ItemNavegacao[] }) {
  const caminho = usePathname();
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
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-center ${itens.length > 5 ? 'text-[10px] leading-tight' : 'text-[11px]'} ${atual ? 'font-bold text-combina-primary' : 'font-semibold text-combina-text-muted'}`}
          >
            <Icone nome={item.icone} tamanho={22} />
            <span>{item.rotulo}</span>
          </Link>
        );
      })}
    </nav>
  );
}
