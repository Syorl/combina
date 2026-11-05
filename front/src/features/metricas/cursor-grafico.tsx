'use client';

import { useState } from 'react';

interface Ponto {
  x: number;
  y: number;
  rotulo: string;
  texto: string;
}

/**
 * Cursor do gráfico: linha vertical + marcador de 8 px com anel da cor da superfície + dica com data e valor.
 * Mouse/toque seguem o ponteiro (alvo = a área toda, maior que a marca); no teclado, foco no gráfico e setas
 * ←/→ (Home/End) percorrem os pontos, anunciados por `aria-live`.
 */
export function CursorGrafico({ titulo, pontos }: { titulo: string; pontos: Ponto[] }) {
  const [i, setI] = useState<number | null>(null);
  const n = pontos.length;
  const p = i === null ? null : pontos[i];

  function pelaPosicao(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    setI(Math.round(frac * (n - 1)));
  }

  function teclado(e: React.KeyboardEvent<HTMLDivElement>) {
    const atual = i ?? n - 1;
    const novo = e.key === 'ArrowLeft' ? atual - 1 : e.key === 'ArrowRight' ? atual + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
    if (novo === null) return;
    e.preventDefault();
    setI(Math.min(n - 1, Math.max(0, novo)));
  }

  // A dica vira para o outro lado perto das bordas, para não sair do cartão.
  const lado = p && p.x > 66 ? '-translate-x-full -ml-3' : p && p.x < 34 ? 'ml-3' : '-translate-x-1/2';

  return (
    <div
      className="absolute inset-0 top-4 cursor-crosshair touch-pan-y rounded-md outline-offset-4 focus-visible:outline-2 focus-visible:outline-combina-primary"
      tabIndex={0}
      role="group"
      aria-label={`${titulo}: use as setas para ler cada ponto`}
      onPointerMove={pelaPosicao}
      onPointerDown={pelaPosicao}
      onPointerLeave={() => setI(null)}
      onFocus={() => setI((v) => v ?? n - 1)}
      onBlur={() => setI(null)}
      onKeyDown={teclado}
    >
      {p ? (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-combina-text-muted/50" style={{ left: `${p.x}%` }} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-combina-surface bg-combina-primary shadow-card"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-3 z-10 flex -translate-y-full flex-col whitespace-nowrap rounded-xl bg-combina-surface px-3 py-2 text-xs shadow-dropdown ${lado}`}
            style={{ left: `${p.x}%` }}
          >
            <span className="text-combina-text-muted">{p.rotulo}</span>
            <strong className="text-sm tabular-nums">{p.texto}</strong>
          </span>
        </>
      ) : null}
      <span className="sr-only" aria-live="polite">{p ? `${p.rotulo}: ${p.texto}` : ''}</span>
    </div>
  );
}
