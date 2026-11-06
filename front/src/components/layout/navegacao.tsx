'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { m } from 'motion/react';
import { useId } from 'react';
import { MOLA } from '@/components/ui/movimento';
import { SeloNaoLidas } from './conversas-ao-vivo';
import { useOcultarAoRolar, useRodape } from './estado-rodape';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { prefetchAgora } from '@/lib/rotas-agora';

export interface ItemNavegacao {
  href: string;
  rotulo: string;
  icone: NomeIcone;
  /** Número no selo (pedidos na fila, pendências). Some quando é zero. */
  contador?: number;
  /** Rotas que também acendem este item (ex.: "Pedidos" vale para propostas e contratações). */
  tambem?: string[];
  /** Selo ligado ao tempo real: total de conversas não lidas. */
  aoVivo?: 'conversas';
}

/** Item que é um botão (ex.: "Mais" do admin, que abre uma folha). */
export interface BotaoNavegacao {
  rotulo: string;
  icone: NomeIcone;
  contador?: number;
  ativo?: boolean;
  aoClicar: () => void;
}

const casa = (caminho: string, href: string) => (href === '/painel' ? caminho === href : caminho === href || caminho.startsWith(`${href}/`));

/** `/painel` só é ativo na própria rota; as demais valem também para sub-rotas e para as rotas em `tambem`. */
export function itemAtivo(caminho: string, item: Pick<ItemNavegacao, 'href' | 'tambem'>): boolean {
  return casa(caminho, item.href) || (item.tambem ?? []).some((h) => casa(caminho, h));
}

function Contador({ valor, rotulo, classe = '' }: { valor?: number; rotulo: string; classe?: string }) {
  if (!valor || valor <= 0) return null;
  return (
    <span key={valor} aria-label={`${valor} ${rotulo}`} className={`anim-salto flex min-w-[18px] items-center justify-center rounded-full bg-combina-primary px-1 text-[10px] font-extrabold leading-[18px] text-white tabular-nums ${classe}`}>
      {valor > 99 ? '99+' : valor}
    </span>
  );
}

function Selo({ item, classe }: { item: ItemNavegacao; classe?: string }) {
  if (item.aoVivo === 'conversas') return <SeloNaoLidas inicial={item.contador ?? 0} classe={classe} />;
  return <Contador valor={item.contador} rotulo="pendentes" classe={classe} />;
}

/** Navegação principal do computador (links em pílula). */
export function NavegacaoDesktop({ itens }: { itens: ItemNavegacao[] }) {
  const caminho = usePathname();
  const grupo = useId();
  if (itens.length === 0) return null;
  return (
    <nav aria-label="Navegação principal" className="hidden shrink-0 gap-0.5 md:flex">
      {itens.map((item) => {
        const atual = itemAtivo(caminho, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={prefetchAgora(item.href)}
            aria-current={atual ? 'page' : undefined}
            className={`relative whitespace-nowrap rounded-xl px-3 py-3 text-sm transition-colors ${atual ? 'font-bold text-combina-primary-dark' : 'font-semibold text-combina-text-subtle hover:bg-combina-background hover:text-combina-primary-hover'}`}
          >
            {atual ? <m.span layoutId={`aba-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-0 -z-0 rounded-xl bg-combina-primary-light" /> : null}
            <span className="relative inline-flex items-center gap-1.5">{item.rotulo}<Selo item={item} /></span>
          </Link>
        );
      })}
    </nav>
  );
}

const classeItem = (atual: boolean) =>
  `relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-center text-[11px] leading-tight ${atual ? 'font-bold text-combina-primary' : 'font-semibold text-combina-text-muted'}`;

/**
 * Barra inferior do celular: 5 itens com ícone e rótulo, fixa embaixo e acima da área segura do iPhone.
 * Some ao rolar para baixo e volta ao rolar para cima (só transform; sem animação com `prefers-reduced-motion`).
 * Com o foco do teclado dentro dela, ela sempre aparece.
 */
export function BarraInferior({ itens, botao }: { itens: ItemNavegacao[]; botao?: BotaoNavegacao }) {
  const caminho = usePathname();
  const grupo = useId();
  const { barraOculta } = useRodape();
  useOcultarAoRolar();
  const total = itens.length + (botao ? 1 : 0);
  const indicador = <m.span layoutId={`aba-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-x-3 -top-2 h-1 rounded-full bg-combina-primary" />;
  return (
    <nav
      aria-label="Navegação principal"
      data-oculta={barraOculta ? '' : undefined}
      className="barra-inferior vidro-regular vidro-barra fixed inset-x-0 bottom-0 z-30 grid border-t border-combina-border-base px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
    >
      {itens.map((item) => {
        const atual = itemAtivo(caminho, item);
        return (
          <Link key={item.href} href={item.href} prefetch={prefetchAgora(item.href)} aria-current={atual ? 'page' : undefined} className={classeItem(atual)}>
            {atual ? indicador : null}
            <span className="relative">
              <Icone nome={item.icone} tamanho={22} />
              <Selo item={item} classe="absolute -right-3 -top-1.5 border-2 border-combina-surface" />
            </span>
            <span>{item.rotulo}</span>
          </Link>
        );
      })}
      {botao ? (
        <button type="button" onClick={botao.aoClicar} aria-haspopup="dialog" className={`sem-pilula ${classeItem(Boolean(botao.ativo))}`}>
          {botao.ativo ? indicador : null}
          <span className="relative">
            <Icone nome={botao.icone} tamanho={22} />
            <Contador valor={botao.contador} rotulo="pendentes" classe="absolute -right-3 -top-1.5 border-2 border-combina-surface" />
          </span>
          <span>{botao.rotulo}</span>
        </button>
      ) : null}
    </nav>
  );
}
