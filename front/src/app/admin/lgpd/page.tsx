import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { CartaoNumero, Paginacao, Secao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import type { PedidoLgpd, RespostaMeta } from '@/features/admin/tipos-gestao';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'LGPD · Admin' };

const TIPOS = { EXPORTACAO: 'Exportação de dados', EXCLUSAO: 'Exclusão de conta' } as const;
const STATUS = { PENDENTE: 'Pendente', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado' } as const;

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${ativo ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`;

function prazo(p: PedidoLgpd) {
  if (p.status !== 'PENDENTE') return <span className="text-combina-text-muted">{p.concluidoEm ? `Atendido em ${formatarData(p.concluidoEm, false)}` : '—'}</span>;
  if (p.diasRestantes < 0) return <Selo cor="vermelho">Vencido há {-p.diasRestantes} {p.diasRestantes === -1 ? 'dia' : 'dias'}</Selo>;
  if (p.diasRestantes <= 3) return <Selo cor="amarelo">{p.diasRestantes === 0 ? 'Vence hoje' : `Faltam ${p.diasRestantes} ${p.diasRestantes === 1 ? 'dia' : 'dias'}`}</Selo>;
  return <Selo cor="verde">Faltam {p.diasRestantes} dias</Selo>;
}

export default async function Lgpd({ searchParams }: { searchParams: Promise<{ tipo?: string; status?: string; pagina?: string }> }) {
  const f = await searchParams;
  const tipo = f.tipo && f.tipo in TIPOS ? f.tipo : undefined;
  const status = f.status && f.status in STATUS ? f.status : undefined;
  const pagina = lerPagina(f.pagina);
  const [r, pendentes] = await Promise.all([
    buscar<RespostaMeta<PedidoLgpd>>('/admin/lgpd', { query: { tipo, status, pagina, porPagina: 15 } }),
    buscar<RespostaMeta<PedidoLgpd>>('/admin/lgpd', { query: { status: 'PENDENTE', porPagina: 100 } }),
  ]);
  const vencidos = pendentes.dados.filter((p) => p.diasRestantes < 0).length;
  const href = (novo: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ tipo, status, ...novo })) if (v) q.set(k, v);
    const s = q.toString();
    return `/admin/lgpd${s ? `?${s}` : ''}`;
  };

  return (
    <Pagina titulo="LGPD" descricao="Pedidos de exportação e de exclusão de dados. O prazo para atender cada pedido é de 15 dias.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <CartaoNumero rotulo="Pedidos pendentes" valor={pendentes.meta.total} cor={pendentes.meta.total > 0 ? 'amarelo' : 'verde'} />
        <CartaoNumero rotulo="Prazo vencido" valor={vencidos} cor={vencidos > 0 ? 'vermelho' : 'verde'} detalhe="Entre os pendentes" />
        <CartaoNumero rotulo="Total no filtro" valor={r.meta.total} />
      </div>

      <nav aria-label="Filtrar pedidos" className="flex flex-wrap gap-2">
        <Link href={href({ tipo: undefined, status: undefined, pagina: undefined })} aria-current={!tipo && !status ? 'page' : undefined} className={chip(!tipo && !status)}>Todos</Link>
        {(Object.entries(TIPOS) as Array<[string, string]>).map(([k, v]) => (
          <Link key={k} href={href({ tipo: tipo === k ? undefined : k, pagina: undefined })} aria-current={tipo === k ? 'page' : undefined} className={chip(tipo === k)}>{v}</Link>
        ))}
        {(Object.entries(STATUS) as Array<[string, string]>).map(([k, v]) => (
          <Link key={k} href={href({ status: status === k ? undefined : k, pagina: undefined })} aria-current={status === k ? 'page' : undefined} className={chip(status === k)}>{v}</Link>
        ))}
      </nav>

      <Secao titulo="Pedidos">
        {r.dados.length === 0 ? (
          <Vazio icone="escudo">Nenhum pedido neste filtro.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {r.dados.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <span className="flex min-w-0 flex-col">
                  <Link href={`/admin/usuarios/${p.usuario.id}`} className="truncate font-bold text-combina-dark hover:underline">{p.usuario.nome}</Link>
                  <span className="text-sm text-combina-text-muted">{TIPOS[p.tipo]} · pedido em {formatarData(p.criadoEm, false)} · prazo {formatarData(p.prazoAtendimento, false)}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  <Selo cor={p.status === 'PENDENTE' ? 'amarelo' : p.status === 'CONCLUIDO' ? 'verde' : 'cinza'}>{STATUS[p.status]}</Selo>
                  {prazo(p)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <Paginacao base="/admin/lgpd" pagina={r.meta.pagina} totalPaginas={r.meta.totalPaginas} params={{ tipo, status }} />
    </Pagina>
  );
}
