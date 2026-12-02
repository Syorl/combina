import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { CartaoNumero, Paginacao, Secao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { GraficoFinanceiro } from '@/features/admin/grafico-financeiro';
import { PERIODOS, brl, periodoValido, type Movimento, type ResumoFinanceiro } from '@/features/admin/tipos';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Financeiro' };

const TIPOS = { SINAL: 'Sinal', SALDO: 'Saldo', REPASSE: 'Repasse', REEMBOLSO: 'Reembolso', CREDITO: 'Crédito' } as const;
const STATUS = { PAGO: 'Pago', EM_CUSTODIA: 'Em custódia', REPASSADO: 'Repassado', REEMBOLSADO: 'Reembolsado', PENDENTE: 'Pendente' } as const;
const COR_STATUS: Record<string, 'verde' | 'amarelo' | 'azul' | 'vermelho' | 'cinza'> = { PAGO: 'verde', EM_CUSTODIA: 'azul', REPASSADO: 'verde', REEMBOLSADO: 'vermelho', PENDENTE: 'amarelo' };

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${ativo ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`;

export default async function PaginaFinanceiro({ searchParams }: { searchParams: Promise<{ periodo?: string; tipo?: string; status?: string; busca?: string; pagina?: string }> }) {
  const f = await searchParams;
  const periodo = periodoValido(f.periodo);
  const tipo = f.tipo && f.tipo in TIPOS ? f.tipo : undefined;
  const status = f.status && f.status in STATUS ? f.status : undefined;
  const busca = f.busca?.trim().slice(0, 80) || undefined;
  const pagina = lerPagina(f.pagina);

  const [resumo, mov] = await Promise.all([
    buscar<ResumoFinanceiro>('/admin/financeiro/resumo', { query: { periodo } }),
    buscar<PaginaApi<Movimento>>('/admin/financeiro/movimentos', { query: { periodo, tipo, status, busca, pagina, porPagina: 15 } }),
  ]);
  const t = resumo.totais;
  const href = (novo: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ periodo, tipo, status, busca, ...novo })) if (v) q.set(k, v);
    return `/admin/financeiro?${q.toString()}`;
  };

  return (
    <Pagina titulo="Financeiro" descricao="Valores simulados da plataforma: o que está em custódia, o que vai ser repassado e o que voltou aos clientes.">
      <nav aria-label="Período" className="flex flex-wrap gap-2">
        {(Object.entries(PERIODOS) as Array<[keyof typeof PERIODOS, string]>).map(([v, rotulo]) => (
          <Link key={v} href={href({ periodo: v, pagina: undefined })} aria-current={v === periodo ? 'page' : undefined} className={chip(v === periodo)}>
            {rotulo}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <CartaoNumero rotulo="Em custódia" valor={brl(t.emCustodia)} detalhe="Retido até o fim dos eventos" />
        <CartaoNumero rotulo="A liberar" valor={brl(t.aLiberar)} detalhe="Repasses prontos" cor={t.aLiberar > 0 ? 'amarelo' : undefined} />
        <CartaoNumero rotulo="Liberado" valor={brl(t.liberado)} detalhe={`Nos últimos ${PERIODOS[periodo]}`} cor="verde" />
        <CartaoNumero rotulo="Reembolsado" valor={brl(t.reembolsado)} detalhe={`Nos últimos ${PERIODOS[periodo]}`} />
        <CartaoNumero rotulo="Créditos" valor={brl(t.creditosEmitidos)} detalhe={`${brl(t.creditosUsados)} já usados`} />
        <CartaoNumero rotulo="Multas de cancelamento" valor={brl(t.multas)} detalhe="Sem taxa da plataforma" />
      </div>

      <Secao titulo="Liberado e reembolsado" descricao={`Por ${periodo === '12m' ? 'mês' : 'dia'}, nos últimos ${PERIODOS[periodo]}`}>
        <GraficoFinanceiro series={resumo.series} porMes={periodo === '12m'} />
      </Secao>

      <Secao titulo="Extrato" descricao={`${mov.total} ${mov.total === 1 ? 'movimento' : 'movimentos'}`}>
        <form method="get" role="search" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="periodo" value={periodo} />
          <div className="flex flex-col gap-1">
            <label htmlFor="f-tipo" className="text-sm font-semibold">Tipo</label>
            <select id="f-tipo" name="tipo" defaultValue={tipo ?? ''} className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3 text-base">
              <option value="">Todos</option>
              {Object.entries(TIPOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-status" className="text-sm font-semibold">Situação</label>
            <select id="f-status" name="status" defaultValue={status ?? ''} className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3 text-base">
              <option value="">Todas</option>
              {Object.entries(STATUS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </div>
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label htmlFor="f-busca" className="text-sm font-semibold">Evento, pessoa ou fornecedor</label>
            <input id="f-busca" name="busca" defaultValue={busca} maxLength={80} className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3.5 text-base" />
          </div>
          <button type="submit" className="min-h-11 rounded-[12px] bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">Filtrar</button>
        </form>

        {mov.dados.length === 0 ? (
          <Vazio icone="inbox">Nenhum movimento com esses filtros.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {mov.dados.map((m) => (
              <li key={m.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-extrabold text-combina-dark">{m.evento.nome}</span>
                  <span className="truncate text-sm text-combina-text-muted">
                    {m.organizador.nome} → {m.fornecedor.nomeComercial} · {formatarData(m.data)}
                  </span>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <Selo cor="cinza">{TIPOS[m.tipo as keyof typeof TIPOS] ?? m.tipo}</Selo>
                  <Selo cor={COR_STATUS[m.status] ?? 'cinza'}>{STATUS[m.status as keyof typeof STATUS] ?? m.status}</Selo>
                  <span className="min-w-24 text-right font-extrabold tabular-nums text-combina-dark">{brl(m.valor)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Paginacao base="/admin/financeiro" pagina={mov.pagina} totalPaginas={mov.totalPaginas} params={{ periodo, tipo, status, busca }} />
      </Secao>
    </Pagina>
  );
}
