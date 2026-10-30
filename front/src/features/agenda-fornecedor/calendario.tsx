import type { AgendaMes, StatusDiaAgenda } from '@/types/dominio';

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Cada estado tem cor E símbolo/texto: a cor sozinha não carrega o significado. */
const ESTADOS: Record<StatusDiaAgenda, { rotulo: string; marca: string; classe: string }> = {
  LIVRE: { rotulo: 'Livre', marca: '○', classe: 'bg-combina-success-bg text-combina-success-text' },
  PRE_RESERVADO: { rotulo: 'Pré-reservado', marca: '◐', classe: 'bg-combina-warning-bg text-combina-warning-text' },
  CONTRATADO: { rotulo: 'Contratado', marca: '●', classe: 'bg-combina-primary-light text-combina-primary-dark' },
  BLOQUEADO_MANUAL: { rotulo: 'Bloqueado', marca: '✕', classe: 'bg-combina-border-light text-combina-text-subtle' },
};

/** Grade do mês (domingo a sábado). `dias` vem da API com a chave `AAAA-MM-DD`. */
export function CalendarioMes({ agenda }: { agenda: AgendaMes }) {
  const [ano, mes] = agenda.mes.split('-').map(Number);
  const primeiro = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const celulas: Array<number | null> = [...Array<null>(primeiro).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];

  return (
    <div className="flex flex-col gap-3">
      <div role="grid" aria-label={`Agenda de ${agenda.mes}`} className="grid grid-cols-7 gap-1">
        {DIAS_SEMANA.map((d) => (
          <div key={d} role="columnheader" className="pb-1 text-center text-xs font-bold uppercase text-combina-text-muted">{d}</div>
        ))}
        {celulas.map((dia, i) => {
          if (dia === null) return <div key={`v${i}`} role="gridcell" aria-hidden="true" />;
          const chave = `${agenda.mes}-${String(dia).padStart(2, '0')}`;
          const d = agenda.dias[chave];
          const e = ESTADOS[d?.status ?? 'LIVRE'];
          const detalhe = d?.status === 'BLOQUEADO_MANUAL' && d.motivoBloqueio ? `, ${d.motivoBloqueio}` : d && d.ocupacao > 0 ? `, ${d.ocupacao} de ${d.capacidade}` : '';
          return (
            <div
              key={chave}
              role="gridcell"
              aria-label={`Dia ${dia}: ${e.rotulo}${detalhe}`}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg p-1 text-center ${e.classe}`}
            >
              <span className="text-sm font-extrabold">{dia}</span>
              <span aria-hidden="true" className="text-xs leading-none">{e.marca}</span>
              <span aria-hidden="true" className="hidden text-[10px] font-semibold leading-3 sm:block">{e.rotulo}</span>
            </div>
          );
        })}
      </div>
      <ul aria-label="Legenda" className="flex flex-wrap gap-2 text-xs">
        {(Object.keys(ESTADOS) as StatusDiaAgenda[]).map((k) => (
          <li key={k} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${ESTADOS[k].classe}`}>
            <span aria-hidden="true">{ESTADOS[k].marca}</span> {ESTADOS[k].rotulo}
          </li>
        ))}
      </ul>
    </div>
  );
}
