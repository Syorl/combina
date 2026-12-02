'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { m } from 'motion/react';
import { useEffect, useId, useState } from 'react';
import { MOLA } from '@/components/ui/movimento';
import { SeloNaoLidas } from './conversas-ao-vivo';
import { useOcultarAoRolar, useRodape } from './estado-rodape';
import { Icone, type NomeIcone } from '@/components/ui/icones';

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
  /** Destaque central elevado na barra inferior do celular (botão "Agora"). */
  destaque?: boolean;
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
    <span
      key={valor}
      aria-label={`${valor} ${rotulo}`}
      className={`anim-salto flex min-w-[18px] items-center justify-center rounded-full bg-combina-primary px-1 text-[10px] font-bold leading-[18px] text-combina-on-primary tabular-nums ${classe}`}
    >
      {valor > 99 ? '99+' : valor}
    </span>
  );
}

function Selo({ item, classe }: { item: ItemNavegacao; classe?: string }) {
  if (item.aoVivo === 'conversas') return <SeloNaoLidas inicial={item.contador ?? 0} classe={classe} />;
  return <Contador valor={item.contador} rotulo="pendentes" classe={classe} />;
}

const CHAVE_TRILHO = 'combina:trilho-recolhido';

const ROTULO_PERFIL: Record<'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN', string> = {
  ORGANIZADOR: 'Organizador',
  FORNECEDOR: 'Fornecedor',
  ADMIN: 'Admin',
};

/**
 * Trilho lateral esquerdo do desktop, recolhível, com ícone e rótulo.
 * A cor de destaque acompanha `--cor-acao` (festa no organizador, maré no fornecedor).
 */
export function TrilhoLateral({ itens, perfil }: { itens: ItemNavegacao[]; perfil?: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN' }) {
  const caminho = usePathname();
  const grupo = useId();
  const [recolhido, setRecolhido] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(CHAVE_TRILHO) === '1') {
        setRecolhido(true); // eslint-disable-line react-hooks/set-state-in-effect -- lê preferência persistida do usuário após hidratação
        document.documentElement.dataset.trilho = 'recolhido';
      }
    } catch {
      /* sem armazenamento local */
    }
    return () => {
      delete document.documentElement.dataset.trilho;
    };
  }, []);

  if (itens.length === 0) return null;

  const alternar = () => {
    setRecolhido((anterior) => {
      const proximo = !anterior;
      if (proximo) document.documentElement.dataset.trilho = 'recolhido';
      else delete document.documentElement.dataset.trilho;
      try {
        localStorage.setItem(CHAVE_TRILHO, proximo ? '1' : '0');
      } catch {
        /* ignora */
      }
      return proximo;
    });
  };

  return (
    <aside
      className="trilho-lateral fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-combina-border-base bg-combina-surface transition-[width] duration-150 md:flex"
      style={{ width: 'var(--largura-trilho)' }}
    >
      <div className={`flex h-[61px] items-center border-b border-combina-border-light px-3 ${recolhido ? 'justify-center' : 'justify-between gap-2'}`}>
        {!recolhido && perfil ? (
          <span className="inline-flex items-center gap-2 truncate rounded-full bg-combina-primary-light px-3 py-1 text-xs font-semibold text-combina-primary-dark">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-combina-primary" />
            <span className="truncate">{ROTULO_PERFIL[perfil]}</span>
          </span>
        ) : null}
        <button
          type="button"
          onClick={alternar}
          aria-expanded={!recolhido}
          aria-label={recolhido ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          title={recolhido ? 'Expandir menu' : 'Recolher menu'}
          className="flex size-11 shrink-0 items-center justify-center rounded-[12px] text-combina-text-muted transition-colors hover:bg-combina-background hover:text-combina-dark"
        >
          <Icone nome={recolhido ? 'chevronDireita' : 'chevronEsquerda'} tamanho={18} />
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex flex-1 flex-col gap-1 overflow-y-auto px-2.5 py-3">
        {itens.map((item) => {
          const atual = itemAtivo(caminho, item);
          const ehAgora = item.icone === 'raio';
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={atual ? 'page' : undefined}
              title={recolhido ? item.rotulo : undefined}
              className={`relative flex min-h-11 items-center gap-3 rounded-[12px] px-3 py-2 text-sm transition-colors ${
                recolhido ? 'justify-center px-0' : ''
              } ${
                atual
                  ? 'font-semibold text-combina-primary-dark'
                  : 'font-medium text-combina-text-subtle hover:bg-combina-background hover:text-combina-dark'
              }`}
            >
              {atual ? (
                <m.span
                  layoutId={`trilho-${grupo}`}
                  transition={MOLA}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[12px] bg-combina-primary-light"
                />
              ) : null}
              <span className="relative flex shrink-0 items-center justify-center">
                <Icone
                  nome={item.icone}
                  tamanho={20}
                  className={atual ? 'text-combina-primary' : ehAgora ? 'text-combina-primary' : undefined}
                />
                {recolhido ? (
                  <Selo item={item} classe="absolute -right-2.5 -top-2 border-2 border-combina-surface" />
                ) : null}
              </span>
              {recolhido ? (
                <span className="sr-only">{item.rotulo}</span>
              ) : (
                <>
                  <span className="relative flex-1 truncate">{item.rotulo}</span>
                  <span className="relative">
                    <Selo item={item} />
                  </span>
                </>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

/** Compatibilidade: mantém o export para telas que importem NavegacaoDesktop diretamente. */
export function NavegacaoDesktop({ itens }: { itens: ItemNavegacao[] }) {
  return <TrilhoLateral itens={itens} />;
}

const classeItem = (atual: boolean) =>
  `relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-[12px] text-center text-[11px] leading-tight transition-colors ${
    atual ? 'font-bold text-combina-primary' : 'font-medium text-combina-text-muted'
  }`;

/**
 * Barra inferior do celular: 4 destinos + botão central elevado "Agora" (círculo na --cor-acao com ícone de raio),
 * respeitando safe-area e alvos de toque de pelo menos 44 px.
 * Some ao rolar para baixo e volta ao subir; com foco de teclado dentro dela, permanece visível.
 */
export function BarraInferior({ itens, botao }: { itens: ItemNavegacao[]; botao?: BotaoNavegacao }) {
  const caminho = usePathname();
  const grupo = useId();
  const { barraOculta } = useRodape();
  useOcultarAoRolar();
  const total = itens.length + (botao ? 1 : 0);
  const indicador = <m.span layoutId={`aba-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-x-3 -top-1.5 h-0.5 rounded-full bg-combina-primary" />;

  return (
    <nav
      aria-label="Navegação principal"
      data-oculta={barraOculta ? '' : undefined}
      className="barra-inferior vidro-regular vidro-barra fixed inset-x-0 bottom-0 z-30 grid overflow-visible border-t border-combina-border-base px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 md:hidden"
      style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
    >
      {itens.map((item) => {
        const atual = itemAtivo(caminho, item);
        if (item.destaque) {
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={atual ? 'page' : undefined}
              className="relative flex min-h-12 flex-col items-center justify-end gap-0.5 text-center text-[11px] font-bold leading-tight text-combina-primary-dark"
            >
              <span
                className={`relative -mt-6 flex size-[52px] items-center justify-center rounded-full bg-combina-primary text-combina-on-primary shadow-[0_10px_24px_-4px_rgba(34,22,58,0.28)] ring-4 ring-combina-surface transition-transform ${
                  atual ? 'scale-105' : ''
                }`}
              >
                <Icone nome={item.icone} tamanho={24} />
                <Selo item={item} classe="absolute -right-1 -top-1 border-2 border-combina-surface" />
              </span>
              <span>{item.rotulo}</span>
            </Link>
          );
        }
        return (
          <Link key={item.href} href={item.href} aria-current={atual ? 'page' : undefined} className={classeItem(atual)}>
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
