'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icone } from './icones';

interface Props {
  /** Nome da lista para leitores de tela (ex.: "Fornecedores perto de você"). */
  rotulo: string;
  /** Classes do contêiner (posição, margens). */
  classe?: string;
  /** Classes da lista (`gap`, `padding`, e `md:grid` quando a lista vira grade no computador). */
  classeLista?: string;
  /** Degradê nas bordas quando há mais itens; desligue sobre mapas e fotos. */
  degrade?: boolean;
  /** Setas menores, para carrosséis dentro de cartões. */
  compacto?: boolean;
  /** Os filhos devem ser `<li>`. */
  children: React.ReactNode;
}

const LIMIAR_ARRASTE = 5; // px que separam clique de arraste

/**
 * Carrossel horizontal: no celular desliza com o dedo; no computador tem setas de vidro (no hover, somem nas pontas),
 * arrastar com o mouse, roda/trackpad horizontal, `scroll-snap`, setas do teclado e degradê indicando que há mais.
 * Se tudo cabe (ex.: vira grade no computador) nenhum controle aparece.
 */
export function Carrossel({ rotulo, classe = '', classeLista = '', degrade = true, compacto = false, children }: Props) {
  const lista = useRef<HTMLUListElement>(null);
  const arraste = useRef<{ x: number; inicio: number; moveu: boolean; id: number } | null>(null);
  const [pode, setPode] = useState({ voltar: false, avancar: false });
  const suprimir = useRef(false);
  const [arrastando, setArrastando] = useState(false);

  const medir = useCallback(() => {
    const el = lista.current;
    if (!el) return;
    const voltar = el.scrollLeft > 2;
    const avancar = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setPode((a) => (a.voltar === voltar && a.avancar === avancar ? a : { voltar, avancar }));
  }, []);

  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    Array.from(el.children).forEach((c) => obs.observe(c));
    return () => obs.disconnect();
  }, [medir]);

  const ir = useCallback((sentido: 1 | -1) => {
    const el = lista.current;
    if (!el) return;
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: sentido * el.clientWidth * 0.85, behavior: reduzido ? 'auto' : 'smooth' });
  }, []);

  const seta = (sentido: 1 | -1) => (
    <button
      type="button"
      aria-label={sentido === 1 ? `Próximos: ${rotulo}` : `Anteriores: ${rotulo}`}
      onClick={(e) => {
        e.preventDefault();
        ir(sentido);
      }}
      className={`vidro-fino sem-pilula absolute top-1/2 z-10 flex -translate-y-1/2 items-center justify-center rounded-full border border-combina-border-base text-combina-dark opacity-0 shadow-dropdown transition-opacity hover:bg-combina-surface focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary group-focus-within/carrossel:opacity-100 group-hover/carrossel:opacity-100 [@media(hover:none)]:hidden ${compacto ? 'size-9' : 'size-11'} ${sentido === 1 ? 'right-1' : 'left-1'}`}
    >
      <Icone nome={sentido === 1 ? 'seta' : 'setaEsquerda'} tamanho={compacto ? 16 : 20} />
    </button>
  );

  return (
    <div className={`group/carrossel relative ${classe}`}>
      <ul
        ref={lista}
        tabIndex={0}
        aria-label={rotulo}
        data-arrastando={arrastando ? '' : undefined}
        onScroll={medir}
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input, textarea, select')) return;
          const sentido = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!sentido || !(sentido === 1 ? pode.avancar : pode.voltar)) return;
          e.preventDefault();
          ir(sentido);
        }}
        onPointerDown={(e) => {
          const el = lista.current;
          if (e.pointerType !== 'mouse' || e.button !== 0 || !el || el.scrollWidth <= el.clientWidth) return;
          arraste.current = { x: e.clientX, inicio: el.scrollLeft, moveu: false, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const a = arraste.current;
          const el = lista.current;
          if (!a || !el) return;
          const dx = e.clientX - a.x;
          if (!a.moveu && Math.abs(dx) < LIMIAR_ARRASTE) return;
          if (!a.moveu) {
            a.moveu = true;
            el.setPointerCapture(a.id);
            setArrastando(true);
          }
          el.scrollLeft = a.inicio - dx;
        }}
        onPointerUp={() => {
          const moveu = arraste.current?.moveu ?? false;
          arraste.current = null;
          if (!moveu) return;
          // O navegador dispara um clique logo após soltar; descartamos só esse, para o arraste não abrir o link.
          setArrastando(false);
          suprimir.current = true;
          setTimeout(() => (suprimir.current = false), 0);
        }}
        onPointerCancel={() => {
          arraste.current = null;
          setArrastando(false);
        }}
        onClickCapture={(e) => {
          if (suprimir.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onDragStart={(e) => e.preventDefault()}
        className={`carrossel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary ${classeLista}`}
      >
        {children}
      </ul>
      {degrade && pode.voltar ? <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-10 bg-gradient-to-r from-combina-background to-transparent" /> : null}
      {degrade && pode.avancar ? <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-10 bg-gradient-to-l from-combina-background to-transparent" /> : null}
      {pode.voltar ? seta(-1) : null}
      {pode.avancar ? seta(1) : null}
    </div>
  );
}
