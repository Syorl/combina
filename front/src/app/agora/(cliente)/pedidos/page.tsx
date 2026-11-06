import type { Metadata } from 'next';
import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Vazio } from '@/components/ui/blocos';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { MODOS_AGORA, STATUS_PEDIDO_AGORA } from '@/features/agora/rotulos';
import { chamarApi } from '@/lib/api';
import { formatarBRL, formatarData } from '@/lib/formatar';
import type { PedidoAgora, StatusPedidoAgora } from '@/types/agora-cliente';

export const metadata: Metadata = { title: 'Meus pedidos Agora' };

const COR: Record<StatusPedidoAgora, string> = {
  AGUARDANDO: 'bg-combina-warning-bg text-combina-warning-text',
  ACEITO: 'bg-combina-info-bg text-combina-info-text',
  PREPARANDO: 'bg-combina-info-bg text-combina-info-text',
  A_CAMINHO: 'bg-combina-primary-light text-combina-primary-dark',
  PRONTO: 'bg-combina-primary-light text-combina-primary-dark',
  CONCLUIDO: 'bg-combina-success-bg text-combina-success-text',
  RECUSADO: 'bg-combina-danger-bg text-combina-danger-text',
  EXPIRADO: 'bg-combina-background text-combina-text-muted',
  CANCELADO: 'bg-combina-background text-combina-text-muted',
};

export default async function MeusPedidosAgora() {
  const r = await chamarApi<unknown>('/agora/pedidos');
  const pedidos = (Array.isArray(r.dados) ? r.dados : ((r.dados as { itens?: PedidoAgora[] } | null)?.itens ?? [])) as PedidoAgora[];
  return (
    <Pagina
      titulo="Meus pedidos Agora"
      acoes={
        <Link href="/agora" className="inline-flex min-h-11 items-center rounded-full bg-combina-primary px-5 font-bold text-white hover:bg-combina-primary-hover">
          Pedir agora
        </Link>
      }
    >
      {!r.ok ? (
        <p role="alert" className="rounded-2xl bg-combina-danger-bg p-4 text-sm text-combina-danger-text">
          {r.erro}
        </p>
      ) : null}
      {r.ok && pedidos.length === 0 ? (
        <Vazio
          icone="caixa"
          acao={
            <Link href="/agora" className="font-bold text-combina-primary-dark underline">
              Ver quem está aberto
            </Link>
          }
        >
          Nenhum pedido ainda. Peça algo pra hoje em poucos toques.
        </Vazio>
      ) : null}
      <ul className="flex flex-col gap-3">
        {pedidos.map((p, i) => (
          <li key={p.id} className="anim-cascata" style={{ '--i': i } as React.CSSProperties}>
            <Link href={`/agora/pedidos/${p.id}`} className="comprime flex items-center gap-3 rounded-[22px] bg-combina-surface p-3 shadow-card hover:shadow-hover">
              <LogoFornecedor logoUrl={p.fornecedor?.logoUrl} tamanho="size-12" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-extrabold">{p.fornecedor?.nomeComercial}</span>
                <span className="truncate text-sm text-combina-text-muted">
                  {formatarData(p.criadoEm)} · {MODOS_AGORA[p.modo] ?? p.modo} · {(p.itens ?? []).map((x) => `${x.quantidade}× ${x.nome}`).join(', ')}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${COR[p.status] ?? ''}`}>{STATUS_PEDIDO_AGORA[p.status] ?? p.status}</span>
                <span className="text-sm font-extrabold tabular-nums">{formatarBRL(p.total)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Pagina>
  );
}
