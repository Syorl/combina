'use client';

import { useEffect } from 'react';
import { vibrar } from '@/lib/vibrar';

const CORES = ['#D6246E', '#FFC23D', '#0B7A71', '#22163A', '#FF6FA8'];

// Posições fixas (sem Math.random: a renderização no servidor e no cliente precisa ser igual).
const PECAS = Array.from({ length: 14 }, (_, i) => {
  const ang = (i / 14) * Math.PI * 2;
  const raio = 70 + (i % 3) * 22;
  return {
    dx: Math.round(Math.cos(ang) * raio),
    dy: Math.round(Math.sin(ang) * raio) - 20,
    giro: (i % 2 ? 1 : -1) * (180 + i * 20),
    cor: CORES[i % CORES.length],
  };
});

/**
 * Momento de recompensa discreto: check que se desenha e confete curto. Reduced-motion: só o check pronto, sem confete.
 * Vibra de leve uma vez, se o aparelho suportar.
 */
export function Celebracao({ titulo, texto }: { titulo: string; texto?: string }) {
  useEffect(() => {
    vibrar(10);
  }, []);

  return (
    <section role="status" aria-label={titulo} className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-combina-success-bg p-5 text-combina-success-text anim-subir">
      <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-combina-success-text text-white">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            className="check-desenha"
            style={{ strokeDasharray: 24, strokeDashoffset: 24, animation: 'tracar 500ms 150ms ease-out forwards' }}
          />
        </svg>
        <span aria-hidden="true" className="confete pointer-events-none absolute inset-0 flex items-center justify-center">
          {PECAS.map((p, i) => (
            <span
              key={i}
              className="absolute block h-2 w-1.5 rounded-sm"
              style={{
                background: p.cor,
                ['--dx' as string]: `${p.dx}px`,
                ['--dy' as string]: `${p.dy}px`,
                ['--giro' as string]: `${p.giro}deg`,
                animation: 'confete 1100ms 250ms ease-out forwards',
              }}
            />
          ))}
        </span>
      </span>
      <div>
        <h2 className="text-lg font-extrabold text-combina-success-text">{titulo}</h2>
        {texto ? <p className="text-sm">{texto}</p> : null}
      </div>
    </section>
  );
}
