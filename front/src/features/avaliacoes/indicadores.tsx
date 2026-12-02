import { Icone } from '@/components/ui/icones';
import { CRITERIOS, type IndicadoresAvaliacoes } from '@/types/dominio';
import { ROTULO_CRITERIO, formatarNota } from './rotulos';

/** Selo de excelência (últimos 90 dias, média ≥ 4,8 e nenhum cancelamento): calculado pela API. */
export function SeloExcelencia() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-combina-success-bg px-3 py-1 text-xs font-extrabold text-combina-success-text">
      <Icone nome="escudo" tamanho={14} /> Selo de excelência
    </span>
  );
}

/** Médias por critério, distribuição de notas e % de recomendação. As barras têm o número ao lado (a cor não é a única pista). */
export function Indicadores({ indicadores: i }: { indicadores: IndicadoresAvaliacoes }) {
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, qtd: i.distribuicaoNotas[`estrela${n}` as 'estrela5'] }));
  const maior = Math.max(1, ...dist.map((d) => d.qtd));
  if (i.totalAvaliacoes === 0) return <p className="text-sm text-combina-text-muted">Ainda sem avaliações reveladas.</p>;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="flex items-center gap-2 font-display text-4xl font-bold leading-10 tracking-[-0.02em] tabular-nums">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="#FFC23D" stroke="#D4950A" strokeWidth="1" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
          </svg>
          {formatarNota(i.notaMedia)}
          <span className="sr-only"> de 5</span>
        </p>
        <p className="text-sm text-combina-text-muted">
          {i.totalAvaliacoes} {i.totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'}
          {i.percentualRecomendacao !== null ? <><br /><strong className="text-combina-dark">{Math.round(i.percentualRecomendacao)}%</strong> recomendam</> : null}
        </p>
        {i.seloExcelencia ? <SeloExcelencia /> : null}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <dl className="flex flex-col gap-2">
          {CRITERIOS.map((c) => (
            <div key={c} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm">
              <dt className="font-semibold">{ROTULO_CRITERIO[c]}</dt>
              <dd className="font-extrabold tabular-nums">{formatarNota(i.mediasPorCriterio[c])}</dd>
              <dd aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-full bg-combina-border-light">
                <span className="block h-full rounded-full bg-combina-primary" style={{ width: `${((i.mediasPorCriterio[c] ?? 0) / 5) * 100}%` }} />
              </dd>
            </div>
          ))}
        </dl>
        <ul aria-label="Distribuição das notas" className="flex flex-col gap-1.5">
          {dist.map((d) => (
            <li key={d.n} className="flex items-center gap-3 text-sm">
              <span className="w-12 shrink-0 font-semibold">{d.n} ★</span>
              <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-combina-border-light">
                <span className="block h-full rounded-full bg-combina-dark" style={{ width: `${(d.qtd / maior) * 100}%` }} />
              </span>
              <span className="w-6 text-right tabular-nums">{d.qtd}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
