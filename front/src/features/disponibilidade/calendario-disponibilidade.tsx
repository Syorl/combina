import Link from 'next/link';
import { Icone } from '@/components/ui/icones';
import type { DisponibilidadeMes } from '@/types/dominio';

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function deslocarMes(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Disponibilidade pública do fornecedor no mês (só livre/ocupado, nunca o motivo). Ocupado = hachura + número riscado,
 * livre = número normal: a cor não é o único sinal. A troca de mês é por link (`?mes=`), funciona sem JS.
 */
export function CalendarioDisponibilidade({ disp, hoje, hrefMes, mesMinimo }: { disp: DisponibilidadeMes; hoje: string; hrefMes: (mes: string) => string; mesMinimo: string }) {
  const [ano, mes] = disp.mes.split('-').map(Number);
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const livres = disp.dias.filter((d) => d.disponivel && d.data >= hoje).length;
  const podeVoltar = disp.mes > mesMinimo;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-extrabold capitalize">{MESES[mes - 1]} {ano}</p>
        <div className="flex items-center">
          {podeVoltar ? (
            <Link href={hrefMes(deslocarMes(disp.mes, -1))} scroll={false} aria-label="Mês anterior" className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background"><Icone nome="seta" tamanho={16} className="rotate-180" /></Link>
          ) : <span className="size-11" />}
          <Link href={hrefMes(deslocarMes(disp.mes, 1))} scroll={false} aria-label="Próximo mês" className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background"><Icone nome="seta" tamanho={16} /></Link>
        </div>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-center text-sm">
        <caption className="sr-only">Disponibilidade em {MESES[mes - 1]} de {ano}: {livres} {livres === 1 ? 'dia livre' : 'dias livres'} a partir de hoje</caption>
        <thead>
          <tr>{SEMANA.map((d, i) => <th key={i} scope="col" abbr={SEMANA_LONGA[i]} className="text-xs font-bold text-combina-text-muted">{d}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: Math.ceil((primeiro + disp.dias.length) / 7) }, (_, s) => (
            <tr key={s}>
              {Array.from({ length: 7 }, (_, c) => {
                const i = s * 7 + c - primeiro;
                const d = disp.dias[i];
                if (!d) return <td key={c} />;
                const passado = d.data < hoje;
                const n = Number(d.data.slice(8, 10));
                return (
                  <td key={c}>
                    <span
                      className={`flex aspect-square items-center justify-center rounded-lg text-[13px] font-bold tabular-nums ${passado ? 'text-combina-text-muted/60' : d.disponivel ? 'bg-combina-success-bg text-combina-success-text' : 'agenda-hachura text-combina-text-muted line-through'} ${d.data === hoje ? 'ring-2 ring-combina-dark ring-inset' : ''}`}
                    >
                      {n}
                      <span className="sr-only">{passado ? ', já passou' : d.disponivel ? ', livre' : ', ocupado'}</span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-combina-text-subtle">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-4 rounded-md bg-combina-success-bg" />Livre</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="agenda-hachura size-4 rounded-md" />Ocupado</li>
      </ul>
    </div>
  );
}
