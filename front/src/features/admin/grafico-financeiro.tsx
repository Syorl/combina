import { brl, type ResumoFinanceiro } from './tipos';

const rotuloData = (d: string, porMes: boolean) => (porMes ? `${d.slice(5, 7)}/${d.slice(2, 4)}` : `${d.slice(8, 10)}/${d.slice(5, 7)}`);

/**
 * Barras agrupadas (liberado × reembolsado) numa só escala. Duas séries: legenda sempre visível, cores distintas
 * pelo tom (terracota e escuro) e uma tabela equivalente para leitores de tela e para quem prefere números.
 */
export function GraficoFinanceiro({ series, porMes }: { series: ResumoFinanceiro['series']; porMes: boolean }) {
  if (series.length === 0) return <p className="rounded-2xl bg-combina-background p-6 text-center text-sm text-combina-text-subtle">Sem movimentos neste período.</p>;
  const maximo = Math.max(...series.flatMap((s) => [s.liberado, s.reembolsado]), 1);
  const largura = 640;
  const altura = 180;
  const passo = largura / series.length;
  const barra = Math.max(3, Math.min(18, passo / 2 - 2));
  const y = (v: number) => (v === 0 ? 1.5 : Math.max(3, (v / maximo) * (altura - 6)));
  const marca = Math.max(1, Math.ceil(series.length / 6));

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-combina-text-subtle">
        <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-sm bg-combina-primary" />Liberado</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-sm bg-combina-dark" />Reembolsado</li>
        <li className="ml-auto text-xs text-combina-text-muted">Máximo: {brl(maximo)}</li>
      </ul>
      <svg viewBox={`0 0 ${largura} ${altura + 20}`} role="img" aria-label={`Gráfico de barras: valores liberados e reembolsados em ${series.length} ${porMes ? 'meses' : 'dias'}. A tabela abaixo traz os mesmos números.`} className="h-auto w-full">
        <line x1={0} x2={largura} y1={altura} y2={altura} className="stroke-combina-border-base" strokeWidth={1} />
        <line x1={0} x2={largura} y1={0} y2={0} className="stroke-combina-border-base" strokeDasharray="2 4" strokeWidth={1} />
        {series.map((s, i) => {
          const x = i * passo + passo / 2;
          return (
            <g key={s.data}>
              <title>{`${rotuloData(s.data, porMes)}: liberado ${brl(s.liberado)}, reembolsado ${brl(s.reembolsado)}`}</title>
              <rect x={x - barra - 1} y={altura - y(s.liberado)} width={barra} height={y(s.liberado)} rx={3} className="fill-combina-primary" />
              <rect x={x + 1} y={altura - y(s.reembolsado)} width={barra} height={y(s.reembolsado)} rx={3} className="fill-combina-dark" />
              {i % marca === 0 ? <text x={x} y={altura + 15} textAnchor="middle" className="fill-combina-text-muted text-[10px]">{rotuloData(s.data, porMes)}</text> : null}
            </g>
          );
        })}
      </svg>
      <details className="text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-combina-primary-dark">Ver como tabela</summary>
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-left">
            <caption className="sr-only">Valores liberados e reembolsados por período</caption>
            <thead><tr><th scope="col" className="py-1.5 pr-4">Período</th><th scope="col" className="py-1.5 pr-4 text-right">Liberado</th><th scope="col" className="py-1.5 text-right">Reembolsado</th></tr></thead>
            <tbody>
              {series.map((s) => (
                <tr key={s.data} className="border-t border-combina-border-light">
                  <th scope="row" className="py-1.5 pr-4 font-semibold">{rotuloData(s.data, porMes)}</th>
                  <td className="py-1.5 pr-4 text-right tabular-nums">{brl(s.liberado)}</td>
                  <td className="py-1.5 text-right tabular-nums">{brl(s.reembolsado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
