import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, Vazio } from '@/components/ui/blocos';
import { brl, type Agenda } from '@/features/admin/tipos';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Agenda de eventos' };

const DIA = 24 * 60 * 60 * 1000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const FORMATO = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: 'long' });
const MES = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** Janela exibida: a semana (segunda a domingo) ou o mês que contém a data de referência. */
function janela(vista: 'semana' | 'mes', ref: Date): { de: Date; ate: Date } {
  if (vista === 'mes') return { de: new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 1)), ate: new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0)) };
  const deslocamento = (ref.getUTCDay() + 6) % 7;
  const de = new Date(ref.getTime() - deslocamento * DIA);
  return { de, ate: new Date(de.getTime() + 6 * DIA) };
}

export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<{ vista?: string; data?: string }> }) {
  const f = await searchParams;
  const vista = f.vista === 'mes' ? 'mes' : 'semana';
  const valida = f.data && /^\d{4}-\d{2}-\d{2}$/.test(f.data) && !Number.isNaN(Date.parse(f.data));
  const ref = new Date(valida ? `${f.data}T12:00:00Z` : `${iso(new Date())}T12:00:00Z`);
  const { de, ate } = janela(vista, ref);
  const anterior = vista === 'mes' ? new Date(Date.UTC(de.getUTCFullYear(), de.getUTCMonth() - 1, 1)) : new Date(de.getTime() - 7 * DIA);
  const proximo = vista === 'mes' ? new Date(Date.UTC(de.getUTCFullYear(), de.getUTCMonth() + 1, 1)) : new Date(de.getTime() + 7 * DIA);
  const agenda = await buscar<Agenda>('/admin/eventos/agenda', { query: { de: iso(de), ate: iso(ate) } });

  const porDia = new Map<string, Agenda['eventos']>();
  for (const e of agenda.eventos) {
    const dia = e.data.slice(0, 10);
    porDia.set(dia, [...(porDia.get(dia) ?? []), e]);
  }
  const link = (v: string, d: Date) => `/admin/agenda?vista=${v}&data=${iso(d)}`;
  const chip = (ativo: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${ativo ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`;
  const titulo = vista === 'mes' ? MES.format(de) : `${FORMATO.format(de)} a ${FORMATO.format(ate)}`;

  return (
    <Pagina titulo="Agenda" descricao="Eventos contratados no período, com os alertas de pagamento e ocorrência.">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Vista" className="flex gap-2">
          <Link href={link('semana', ref)} aria-current={vista === 'semana' ? 'page' : undefined} className={chip(vista === 'semana')}>Semana</Link>
          <Link href={link('mes', ref)} aria-current={vista === 'mes' ? 'page' : undefined} className={chip(vista === 'mes')}>Mês</Link>
        </nav>
        <nav aria-label="Período" className="ml-auto flex gap-2">
          <Link href={link(vista, anterior)} className={chip(false)}>Anterior</Link>
          <Link href={link(vista, new Date())} className={chip(false)}>Hoje</Link>
          <Link href={link(vista, proximo)} className={chip(false)}>Próximo</Link>
        </nav>
      </div>

      <Secao titulo={titulo} descricao={`${agenda.totalEventos} ${agenda.totalEventos === 1 ? 'evento' : 'eventos'}`}>
        {agenda.eventos.length === 0 ? (
          <Vazio icone="calendario">Nenhum evento com contratação neste período.</Vazio>
        ) : (
          <ol className="flex flex-col gap-5">
            {[...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, eventos]) => (
              <li key={dia} className="flex flex-col gap-2">
                <h3 className="text-sm font-extrabold text-combina-text-muted first-letter:uppercase">{FORMATO.format(new Date(`${dia}T12:00:00Z`))}</h3>
                <ul className="flex flex-col gap-3">
                  {eventos.map((e) => (
                    <li key={e.id} className="flex flex-col gap-2 rounded-2xl border border-combina-border-base bg-combina-background p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-base font-extrabold text-combina-dark">{e.nome}</h4>
                          <p className="text-sm text-combina-text-muted">{e.organizador.nome}{e.cidade ? ` · ${e.cidade}/${e.uf}` : ''}</p>
                        </div>
                        <span className="font-extrabold tabular-nums text-combina-dark">{brl(e.valorTotalContratado)}</span>
                      </div>
                      <p className="text-sm text-combina-text-subtle">
                        {e.totalContratacoesAtivas} {e.totalContratacoesAtivas === 1 ? 'contratação ativa' : 'contratações ativas'}:{' '}
                        {e.contratacoes.map((c) => c.fornecedor).join(', ') || '—'}
                      </p>
                      {e.alertas.length > 0 ? (
                        <ul aria-label="Alertas" className="flex flex-col gap-1.5">
                          {e.alertas.map((a) => (
                            <li key={a} className="flex items-start gap-2 rounded-xl bg-combina-warning-bg px-3 py-2 text-xs font-bold text-combina-warning-text">
                              <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-current" />
                              <span className="min-w-0">{a}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Secao>
    </Pagina>
  );
}
