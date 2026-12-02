import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Secao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { PERIODOS, ROTULO_RISCO, brl, type ContratacaoAdmin, type Risco } from '@/features/admin/tipos';
import { STATUS_CONTRATACAO, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Contratações' };

const RISCOS_FILTRO = { QUALQUER_RISCO: 'Qualquer risco', ...ROTULO_RISCO } as const;
const COR_STATUS = { PRE_RESERVADA: 'amarelo', ATIVA: 'verde', CANCELADA: 'vermelho', EXPIRADA: 'cinza' } as const;

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${ativo ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`;

export default async function PaginaContratacoes({ searchParams }: { searchParams: Promise<{ status?: string; risco?: string; periodo?: string; busca?: string; pagina?: string }> }) {
  const f = await searchParams;
  const status = f.status && f.status in STATUS_CONTRATACAO ? f.status : undefined;
  const risco = f.risco && f.risco in RISCOS_FILTRO ? f.risco : undefined;
  const periodo = f.periodo && f.periodo in PERIODOS ? f.periodo : undefined;
  const busca = f.busca?.trim().slice(0, 80) || undefined;
  const pagina = lerPagina(f.pagina);

  const r = await buscar<PaginaApi<ContratacaoAdmin>>('/admin/contratacoes', { query: { status, risco, periodo, busca, pagina, porPagina: 15 } });
  const href = (novo: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, risco, periodo, busca, ...novo })) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/admin/contratacoes?${s}` : '/admin/contratacoes';
  };

  return (
    <Pagina titulo="Contratações" descricao="Todas as contratações da plataforma, com os sinais de risco que pedem acompanhamento.">
      <Secao titulo="Filtros">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-bold text-combina-text-muted">Risco</span>
          <nav aria-label="Filtrar por risco" className="flex flex-wrap gap-2">
            <Link href={href({ risco: undefined, pagina: undefined })} aria-current={!risco ? 'page' : undefined} className={chip(!risco)}>Todas</Link>
            {Object.entries(RISCOS_FILTRO).map(([v, rotulo]) => (
              <Link key={v} href={href({ risco: v, pagina: undefined })} aria-current={risco === v ? 'page' : undefined} className={chip(risco === v)}>{rotulo}</Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-bold text-combina-text-muted">Situação</span>
          <nav aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
            <Link href={href({ status: undefined, pagina: undefined })} aria-current={!status ? 'page' : undefined} className={chip(!status)}>Todas</Link>
            {Object.entries(STATUS_CONTRATACAO).map(([v, rotulo]) => (
              <Link key={v} href={href({ status: v, pagina: undefined })} aria-current={status === v ? 'page' : undefined} className={chip(status === v)}>{rotulo}</Link>
            ))}
          </nav>
        </div>
        <form method="get" role="search" className="flex flex-wrap items-end gap-3">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          {risco ? <input type="hidden" name="risco" value={risco} /> : null}
          <div className="flex flex-col gap-1">
            <label htmlFor="c-periodo" className="text-sm font-semibold">Criadas nos últimos</label>
            <select id="c-periodo" name="periodo" defaultValue={periodo ?? ''} className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3 text-base">
              <option value="">Qualquer data</option>
              {Object.entries(PERIODOS).map(([v, rotulo]) => <option key={v} value={v}>{rotulo}</option>)}
            </select>
          </div>
          <div className="flex min-w-48 flex-1 flex-col gap-1">
            <label htmlFor="c-busca" className="text-sm font-semibold">Evento, pessoa, fornecedor ou código</label>
            <input id="c-busca" name="busca" defaultValue={busca} maxLength={80} className="min-h-11 rounded-[12px] border border-combina-border-focus bg-combina-surface px-3.5 text-base" />
          </div>
          <button type="submit" className="min-h-11 rounded-[12px] bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">Buscar</button>
        </form>
      </Secao>

      {r.dados.length === 0 ? (
        <Vazio icone="inbox">Nenhuma contratação com esses filtros.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {r.dados.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 rounded-[18px] border border-combina-border-base bg-combina-surface p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="flex min-w-0 flex-col">
                  <h2 className="truncate text-base font-extrabold text-combina-dark">{c.evento.nome}</h2>
                  <span className="text-sm text-combina-text-muted">
                    {c.evento.data ? formatarData(c.evento.data, false) : 'Sem data'}
                    {c.evento.cidade ? ` · ${c.evento.cidade}/${c.evento.uf}` : ''}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-lg font-extrabold tabular-nums text-combina-dark">{brl(c.valor)}</span>
                  <Selo cor={COR_STATUS[c.status as keyof typeof COR_STATUS] ?? 'cinza'}>{STATUS_CONTRATACAO[c.status as keyof typeof STATUS_CONTRATACAO] ?? c.status}</Selo>
                </div>
              </div>
              <p className="text-sm text-combina-text-subtle">
                <strong className="text-combina-dark">{c.organizador.nome}</strong> contratou <strong className="text-combina-dark">{c.fornecedor.nomeComercial}</strong>
                {' · '}sinal {brl(c.valorSinal)} · saldo {brl(c.saldoRestante)}
                {c.saldoVenceEm && c.saldoRestante > 0 ? ` (vence em ${formatarData(c.saldoVenceEm, false)})` : ''}
              </p>
              {c.riscos.length > 0 ? (
                <ul aria-label="Sinais de risco" className="flex flex-wrap gap-2">
                  {c.riscos.map((x: Risco) => (
                    <li key={x}><Selo cor={x === 'FORNECEDOR_SUSPENSO' || x === 'SALDO_VENCIDO' ? 'vermelho' : 'amarelo'}>{ROTULO_RISCO[x]}</Selo></li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/admin/contratacoes" pagina={r.pagina} totalPaginas={r.totalPaginas} params={{ status, risco, periodo, busca }} />
    </Pagina>
  );
}
