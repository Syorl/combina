import { CursorGrafico } from './cursor-grafico';

/** Altura útil: o pico fica a 88% para sobrar respiro no topo. */
const y = (v: number, max: number) => 100 - (max > 0 ? (v / max) * 88 : 0);

/**
 * Gráfico de área de UMA série (um gráfico por medida, nunca eixo duplo). SVG desenhado no servidor, traço de 2 px que
 * não distorce (`non-scaling-stroke`), grade recessiva, rótulos em tokens de texto. O cursor (hover e setas do teclado)
 * é o único pedaço cliente. O mesmo dado está na tabela da página.
 */
export function GraficoArea({ titulo, total, valores, rotulos, textos, maxTexto }: { titulo: string; total: string; valores: number[]; rotulos: string[]; textos: string[]; maxTexto: string }) {
  const n = valores.length;
  const max = Math.max(0, ...valores);
  const x = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100);
  const linha = valores.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(2)},${y(v, max).toFixed(2)}`).join(' ');
  const area = `${linha} L100,100 L0,100 Z`;
  const pontos = valores.map((v, i) => ({ x: x(i), y: y(v, max), rotulo: rotulos[i], texto: textos[i] }));

  return (
    <figure className="flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-5">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-bold text-combina-text-subtle">{titulo}</span>
        <span className="text-[22px] font-extrabold tabular-nums tracking-[-0.3px]">{total}</span>
      </figcaption>
      <div className="relative">
        <span className="absolute left-0 top-0 text-[11px] font-semibold tabular-nums text-combina-text-muted">{max > 0 ? maxTexto : ''}</span>
        <div className="relative h-32 pt-4">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden="true">
            {/* Grade recessiva: pico e base. */}
            <line x1="0" x2="100" y1="12" y2="12" stroke="var(--color-combina-border-base)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            <line x1="0" x2="100" y1="100" y2="100" stroke="var(--color-combina-border-focus)" vectorEffect="non-scaling-stroke" />
            {max > 0 ? (
              <>
                <path d={area} fill="var(--color-combina-primary)" fillOpacity="0.12" />
                <path d={linha} fill="none" stroke="var(--color-combina-primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </>
            ) : null}
          </svg>
          {max > 0 ? <CursorGrafico titulo={titulo} pontos={pontos} /> : (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-combina-text-muted">Nada no período ainda</p>
          )}
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-combina-text-muted" aria-hidden="true">
          <span>{rotulos[0]}</span>
          <span>{rotulos[n - 1]}</span>
        </div>
      </div>
    </figure>
  );
}
