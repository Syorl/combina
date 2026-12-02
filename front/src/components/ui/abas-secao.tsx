'use client';

import { m } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { MOLA } from './movimento';

/**
 * Abas de seção de uma loja/cardápio: ficam presas logo abaixo do cabeçalho ao rolar, rolam a página até a seção
 * tocada e acendem a seção que está na tela (scroll-spy). Cada seção precisa de `id`.
 */
export function AbasSecao({ secoes, rotulo = 'Seções' }: { secoes: Array<{ id: string; rotulo: string }>; rotulo?: string }) {
  const [ativa, setAtiva] = useState(secoes[0]?.id ?? '');
  const grupo = useId();
  const lista = useRef<HTMLUListElement>(null);
  // Enquanto a rolagem disparada por um toque acontece, o scroll-spy não troca a aba (senão ela pisca no caminho).
  const travada = useRef(0);

  useEffect(() => {
    const alvos = secoes.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => Boolean(e));
    if (alvos.length === 0) return;
    const visiveis = new Map<string, number>();
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) visiveis.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : Infinity);
        if (Date.now() < travada.current) return;
        const primeira = [...visiveis.entries()].filter(([, t]) => t !== Infinity).sort((a, b) => a[1] - b[1])[0];
        if (primeira) setAtiva(primeira[0]);
      },
      // Faixa logo abaixo das abas: a seção que cruza o terço de cima da tela é a "atual".
      { rootMargin: '-140px 0px -60% 0px' },
    );
    alvos.forEach((a) => obs.observe(a));
    return () => obs.disconnect();
  }, [secoes]);

  // Mantém a aba ativa à vista quando a lista rola na horizontal.
  useEffect(() => {
    const el = lista.current?.querySelector<HTMLElement>(`[data-secao="${ativa}"]`);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [ativa]);

  if (secoes.length < 2) return null;
  return (
    <nav aria-label={rotulo} className="abas-secao vidro-regular vidro-barra sticky z-[15] -mx-4 border-b border-combina-border-base md:mx-0 md:rounded-[18px] md:border">
      <ul ref={lista} className="carrossel gap-1 px-3 py-1.5">
        {secoes.map((s) => {
          const atual = s.id === ativa;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                data-secao={s.id}
                aria-current={atual ? 'location' : undefined}
                onClick={(e) => {
                  const alvo = document.getElementById(s.id);
                  if (!alvo) return;
                  e.preventDefault();
                  setAtiva(s.id);
                  travada.current = Date.now() + 700;
                  const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  // Desconta o cabeçalho fixo e as próprias abas (presas logo abaixo dele).
                  const nav = (e.currentTarget as HTMLElement).closest('nav');
                  const folga = (nav?.getBoundingClientRect().bottom ?? 120) + 12;
                  window.scrollTo({ top: alvo.getBoundingClientRect().top + window.scrollY - folga, behavior: reduzido ? 'auto' : 'smooth' });
                  history.replaceState(history.state, '', `#${s.id}`);
                }}
                className={`relative inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-sm transition-colors ${atual ? 'font-bold text-combina-primary-dark' : 'font-semibold text-combina-text-subtle hover:text-combina-dark'}`}
              >
                {atual ? <m.span layoutId={`secao-${grupo}`} transition={MOLA} aria-hidden="true" className="absolute inset-0 rounded-full bg-combina-primary-light" /> : null}
                <span className="relative">{s.rotulo}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
